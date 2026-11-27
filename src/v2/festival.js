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
  // two pools of glowing points: the sky (big sparks, seen from far) and close-up things (sparkler, fountain, steam)
  function pool(N, size) {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), base = new Float32Array(N * 3), vel = new Float32Array(N * 3);
    const life = new Float32Array(N), max = new Float32Array(N), drag = new Float32Array(N), grav = new Float32Array(N);
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}));
    pts.frustumCulled = false;
    root.add(pts);
    let next = 0;
    return {
      emit(x, y, z, vx, vy, vz, secs, c, dr = 0.9, g = -6) {
        const i = next++ % N;
        pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); base.set(c, i * 3);
        life[i] = max[i] = secs; drag[i] = dr; grav[i] = g;
      },
      clear() { life.fill(0); for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999; },
      update(dt, bright) {
        let alive = false;
        for (let i = 0; i < N; i++) {
          if (life[i] <= 0) continue;
          life[i] -= dt;
          if (life[i] <= 0) { pos[i * 3 + 1] = -999; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
          alive = true;
          const k = 1 - drag[i] * dt;
          vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k + grav[i] * dt; vel[i * 3 + 2] *= k;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          const f = Math.min(1, life[i] / max[i] * 1.6) * bright * (0.75 + Math.random() * 0.5);  // twinkle
          col[i * 3] = base[i * 3] * f; col[i * 3 + 1] = base[i * 3 + 1] * f; col[i * 3 + 2] = base[i * 3 + 2] * f;
        }
        pts.visible = alive;
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
      },
    };
  }
  const burstPool = pool(6000, 1.3), near = pool(3000, 0.09);
  const emit = (...a) => burstPool.emit(...a);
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
      const far = Math.max(220, camera.position.y * 2.2);
      if (d > 40 && d < far && (k > 40 || ahead > 0.5)) g = q;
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

  // ---------------------------------------------------------------- 赶集: the New Year market along the lane by home
  // (by day), 年夜饭: dumplings on the table in the old home's side room (evening), 放花炮: children with a sparkler
  // and a fountain by the lane (dusk and night)
  const scenes = new THREE.Group();
  root.add(scenes);
  const solid = (c) => new THREE.MeshLambertMaterial({color: c});
  const M = {lightWood: solid(0xc8a070), wood: solid(0x8a5a36), woodD: solid(0x5e3a22), red: solid(0xc8262c), redD: solid(0x9a1a20), gold: solid(0xe8b84a),
    white: solid(0xf4efe4), cream: solid(0xf2e6c8), orange: solid(0xf08a1c), apple: solid(0xd23a2a), green: solid(0x4f8a3a),
    blue: solid(0x3f6aa8), cloth: solid(0xd8c8a0), dark: solid(0x2a2420), steel: solid(0x6a6a6a), yellow: solid(0xf2c62a), pink: solid(0xe86a9a)};
  const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const cyl = (r0, r1, h, m, x, y, z, parent, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const ball = (r, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m); o.position.set(x, y, z); parent.add(o); return o; };

  // -- the market: ten stalls on the north side of the lane, awnings in bright cloth, the things everyone bought for the New Year
  const market = new THREE.Group();
  scenes.add(market);
  const GOODS = ['couplets', 'lanterns', 'firecrackers', 'oranges', 'sweets', 'apples', 'couplets', 'toys', 'firecrackers', 'vegetables'];
  const AWN = [M.red, M.blue, M.yellow, M.red, M.green, M.blue, M.red, M.pink, M.yellow, M.green];
  const sellers = [];
  const SELL = ['grandpa', 'aunt', 'jacket', 'woman', 'shopkeeper', 'driver', 'granny', 'young man', 'woman', 'farmer'];
  GOODS.forEach((kind, i) => {
    const x = -97 + i * 3.9, z = 90.4, s = new THREE.Group();
    s.position.set(x, ground, z);
    market.add(s);
    box(2.2, 0.08, 0.9, M.wood, 0, 0.78, 0, s);                       // the table top
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) cyl(0.03, 0.03, dz < 0 ? 2.3 : 0.78, M.woodD, dx * 1.05, (dz < 0 ? 2.3 : 0.78) / 2, dz * 0.4, s, 5);
    box(2.2, 0.02, 0.55, M.cloth, 0, 0.83, 0.1, s);                   // a cloth on the table
    const awn = box(2.5, 0.05, 1.5, AWN[i], 0, 2.15, -0.1, s);
    awn.rotation.x = -0.18;
    for (let k = 0; k < 6; k++) box(0.4, 0.18, 0.02, k % 2 ? M.white : AWN[i], -1.05 + k * 0.42, 1.98, 0.62, s);  // the scalloped edge
    // the goods
    for (let k = 0; k < 7; k++) {
      const gx = -0.9 + k * 0.3;
      if (kind === 'couplets') { box(0.24, 0.02, 0.5, M.red, gx, 0.86, 0.05, s); box(0.16, 0.8, 0.01, M.red, gx, 1.6, -0.38, s); }
      if (kind === 'lanterns') { cyl(0.13, 0.13, 0.22, M.red, gx, 1.75 - (k % 2) * 0.2, 0.1, s); cyl(0.07, 0.07, 0.04, M.gold, gx, 1.88 - (k % 2) * 0.2, 0.1, s); }
      if (kind === 'firecrackers') { const b = cyl(0.06, 0.06, 0.45, M.red, gx, 0.95, 0.05, s, 8); b.rotation.z = Math.PI / 2; box(0.2, 0.01, 0.12, M.gold, gx, 1.01, 0.05, s); }
      if (kind === 'oranges' || kind === 'apples') for (let j = 0; j < 4; j++) ball(0.07, kind === 'oranges' ? M.orange : M.apple, gx + (j % 2) * 0.12 - 0.06, 0.9 + (j > 1 ? 0.1 : 0), 0.05 + (j % 2) * 0.1, s);
      if (kind === 'sweets') box(0.22, 0.12, 0.3, [M.pink, M.yellow, M.red, M.green][k % 4], gx, 0.9, 0.05, s);
      if (kind === 'toys') { ball(0.09, [M.yellow, M.blue, M.pink][k % 3], gx, 0.92, 0.05, s); cyl(0.004, 0.004, 0.5, M.woodD, gx + 0.1, 1.1, -0.1, s, 3); }
      if (kind === 'vegetables') { ball(0.11, M.green, gx, 0.93, 0.05, s).scale.set(0.9, 1.2, 0.9); }
    }
    // the seller behind the table, and a collider so the boy walks round the stall
    const t = villagerTemplates[SELL[i]];
    if (t) {
      const rig = bakeRig(makeRig(t));
      rig.root.position.set(x, ground, z - 0.75);
      rig.root.rotation.y = Math.PI;  // facing the lane (+z)
      market.add(rig.root);
      sellers.push(rig);
    }
  });
  // shoppers: villagers browsing up and down the stalls
  const shoppers = [];
  ['woman', 'kid girl', 'driver', 'granny', 'teen', 'young man', 'kid boy', 'aunt', 'jacket', 'woman'].forEach((id, i) => {
    if (!villagerTemplates[id]) return;
    const rig = bakeRig(makeRig(villagerTemplates[id]));
    market.add(rig.root);
    shoppers.push({rig, x0: -98 + (i % 5) * 8, span: 6 + (i % 3) * 3, z: 92.0 + (i % 3) * 0.9, ph: i * 1.7, v: 0.7 + (i % 4) * 0.15, stop: (i % 4) * 2.3});
  });

  // -- the New Year's Eve dinner (年夜饭) in the old home's courtyard, in front of the main house under the lanterns:
  // the whole family round a round table - the parents at the head, the elder brother's family, the owner and his wife
  const dinner = new THREE.Group();
  const FLOOR = 0.2, TX = -31.6, TZ = 110.9, TR = 0.78;
  dinner.position.set(TX, FLOOR, TZ);
  scenes.add(dinner);
  cyl(TR, TR, 0.05, M.woodD, 0, 0.74, 0, dinner, 28);                // the round table top
  cyl(0.1, 0.16, 0.72, M.woodD, 0, 0.36, 0, dinner, 10);              // its pedestal
  cyl(0.3, 0.34, 0.04, M.woodD, 0, 0.02, 0, dinner, 14);
  const plate = (x, z, r = 0.14) => cyl(r, r * 0.8, 0.02, M.white, x, 0.775, z, dinner, 16);
  plate(0, 0, 0.22);                                                   // the big plate of dumplings in the middle
  const dumpGeo = new THREE.SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.8, 0.7);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2 * (k < 10 ? 1 : 1.6), r = k < 10 ? 0.14 : 0.06;
    const d = new THREE.Mesh(dumpGeo, M.cream);
    d.position.set(Math.cos(a) * r, 0.79, Math.sin(a) * r);
    d.rotation.y = a + Math.PI / 2;
    dinner.add(d);
  }
  // the dishes in a ring: 年年有鱼 the whole fish, braised pork, greens, cold dishes, peanuts
  const DISHES = [[0x9a5228, [2.6, 0.6, 1]], [0x8a3a1a, [1.5, 0.6, 1.3]], [0x4f8a3a, [1.6, 0.5, 1.3]], [0xd8a040, [1.4, 0.5, 1.4]], [0xa04030, [1.3, 0.6, 1.3]], [0xe8d8b0, [1.4, 0.5, 1.4]]];
  DISHES.forEach(([c, sc], k) => {
    const a = k / DISHES.length * Math.PI * 2 + 0.3, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42;
    plate(x, z, 0.12);
    ball(0.05, solid(c), x, 0.8, z, dinner).scale.set(...sc);
  });
  const FAMILY = ['father', 'mother', 'wife', 'son', 'daughter', 'huan', 'girl', 'me'];  // round the table, the parents at the head
  const diners = [];
  FAMILY.forEach((id, k) => {
    const a = -Math.PI / 2 + (k - 0.5) / FAMILY.length * Math.PI * 2;  // the head of the table to the north, facing the yard
    const x = Math.cos(a) * (TR + 0.3), z = Math.sin(a) * (TR + 0.3);
    const bx = Math.cos(a) * (TR - 0.12), bz = Math.sin(a) * (TR - 0.12);
    cyl(0.05, 0.035, 0.05, M.white, bx, 0.795, bz, dinner, 10);     // a bowl at each place
    const ch = box(0.008, 0.008, 0.22, M.wood, bx + Math.sin(a) * 0.08, 0.78, bz - Math.cos(a) * 0.08, dinner); ch.rotation.y = -a;
    // a light wooden chair: thin legs, a slatted seat and a low back, turned to the table
    const chair = new THREE.Group();
    chair.position.set(Math.cos(a) * (TR + 0.36), 0, Math.sin(a) * (TR + 0.36));
    chair.rotation.y = Math.atan2(chair.position.x, chair.position.z);
    for (const [lx, lz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) box(0.03, lz > 0 ? 0.82 : 0.42, 0.03, M.lightWood, lx, (lz > 0 ? 0.82 : 0.42) / 2, lz, chair);
    box(0.38, 0.03, 0.36, M.lightWood, 0, 0.43, 0, chair);
    for (const y of [0.62, 0.76]) box(0.36, 0.05, 0.02, M.lightWood, 0, y, 0.16, chair);
    dinner.add(chair);
    if (!villagerTemplates[id]) return;
    const rig = bakeRig(makeRig(villagerTemplates[id]));
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = Math.atan2(x, z);  // facing the middle of the table
    dinner.add(rig.root);
    diners.push(rig);
  });
  const lamp = new THREE.PointLight(0xffc880, 6, 6, 1.6);
  lamp.position.set(0, 2.2, 0);
  dinner.add(lamp);

  // -- the children's fireworks by the lane: a sparkler, a fountain on the ground
  const kidsFw = new THREE.Group();
  scenes.add(kidsFw);
  const KX = -50, KZ = 92.6;
  const kids = [];
  for (const [id, dx, yaw] of [['kid boy', -0.6, 0.6], ['kid girl', 1.1, -0.5]]) {
    if (!villagerTemplates[id]) continue;
    const rig = bakeRig(makeRig(villagerTemplates[id]));
    rig.root.position.set(KX + dx, ground, KZ);
    rig.root.rotation.y = yaw;
    kidsFw.add(rig.root);
    kids.push(rig);
  }
  const fountain = cyl(0.08, 0.1, 0.18, M.red, KX + 0.4, ground + 0.09, KZ - 1.4, kidsFw, 10);
  const sparkler = cyl(0.004, 0.004, 0.45, M.steel, 0, 0, 0, kidsFw, 3);
  const hand = new THREE.Vector3();

  // ---------------------------------------------------------------- the switch on the calendar card
  const body = document.querySelector('.v2-cal-body');
  const row = document.createElement('div');
  row.className = 'v2-cal-row v2-cal-small';
  row.innerHTML = '<button type="button" class="v2-festival-btn" aria-pressed="false">🧧 过年 Spring Festival</button>';
  body?.append(row);
  const btn = row.querySelector('button');
  let on = false, launchT = 0, popT = 0, haloT = 0, boost = 1;
  function set(v) {
    on = v;
    root.visible = v;
    btn.setAttribute('aria-pressed', String(v));
    btn.classList.toggle('on', v);
    if (v && ![1, 2].includes(climate.month)) climate.setMonth(2);  // the holiday falls in January or February
    climate.setTag?.(v ? '除夕 · 腊月三十' : null);  // the calendar shows New Year's Eve, not just the month
    if (!v) { burstPool.clear(); near.clear(); shells.length = 0; }
  }
  btn.addEventListener('click', () => { sounds.unlock(); set(!on); });
  // ?festival turns it on once the page has finished setting up (it changes the month, which the map listens to)
  if (new URLSearchParams(location.search).has('festival')) setTimeout(() => set(true), 0);

  const up = new THREE.Vector3();
  return {
    get on() { return on; }, set, gates,
    /** more fireworks at once (a film's wide shot over the whole village) */
    setBoost(k) { boost = k; },
    update(dt, t) {
      if (!on) return;
      const h = getHour(), night = h >= 17.5 || h < 5.5;
      lanternMat.color.setHex(night ? 0xff5a3a : 0xc8282a);
      // fireworks all evening, a few by day (smoke-white in daylight), and the pop of firecrackers
      if ((launchT -= dt) <= 0) { launchT = (night ? 0.15 + Math.random() * 0.35 : 2.5 + Math.random() * 4) / boost; if (night || Math.random() < 0.5) launch(); }
      if ((popT -= dt) <= 0) { popT = 0.6 + Math.random() * 2.5; if (Math.random() < 0.6) sounds.crackle(); }
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i];
        s.vy -= 9.8 * dt * 0.6;
        s.y += s.vy * dt;
        emit(s.x + (Math.random() - 0.5) * 0.2, s.y, s.z, 0, -2, 0, 0.5, [1, 0.75, 0.4], 2);
        if (s.y >= ground + s.top || s.vy < 4) { burst(s); shells.splice(i, 1); }
      }
      burstPool.update(dt, night ? 0.8 : 0.3);
      near.update(dt, 1);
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
      // the scenes of the day: the market by day, the dinner and the children's fireworks in the evening
      market.visible = h >= 8 && h < 17;  // the New Year's Eve market goes on until the light fades
      dinner.visible = h >= 17.5 && h < 22;
      kidsFw.visible = h >= 17.5 && h < 21.5;
      if (market.visible) {
        for (const [k, r] of sellers.entries()) { POSE.biped(r, t + k, 0, 0); r.parts['arm R'].rotation.x = 0.5 + Math.sin(t * 1.3 + k) * 0.35; }
        for (const sh of shoppers) {
          // the crowd drifts one way down the row of stalls (west, into the market), pausing now and then; past the
          // last stall each one comes round again from the east end
          const W0 = -103, W1 = -56;
          sh.x ??= W0 + ((sh.ph * 7.3) % (W1 - W0));
          const pause = Math.sin(t * 0.4 + sh.stop) > 0.75;
          if (!pause) sh.x -= sh.v * dt;
          if (sh.x < W0) sh.x += W1 - W0;
          sh.rig.root.position.set(sh.x, ground, sh.z);
          sh.rig.root.rotation.y = Math.PI / 2;  // facing west, the way they walk
          sh.phase = (sh.phase || 0) + (pause ? 0 : sh.v * dt * 3.1);
          POSE.biped(sh.rig, t + sh.ph, pause ? 0 : sh.v, sh.phase);
        }
      }
      if (dinner.visible) {
        for (const [k, r] of diners.entries()) {
          POSE.biped(r, t + k, 0, 0);
          const P = r.parts;
          P.hips.position.y -= (r.rest.hips?.p.y ?? 0.9) * 0.47;
          P['leg L'].rotation.x = P['leg R'].rotation.x = 1.45;
          P['knee L'].rotation.x = P['knee R'].rotation.x = -1.4;
          P['arm R'].rotation.x = 1.0 + Math.max(0, Math.sin(t * 1.6 + k * 2)) * 0.5;  // reaching for the dumplings
          P['arm L'].rotation.x = 0.7;
        }
        if (Math.random() < dt * 30) near.emit(TX + (Math.random() - 0.5) * 0.2, FLOOR + 0.85, TZ + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.05, 0.25, 0, 2.2, [0.5, 0.5, 0.5], 0.4, 0.1);  // steam rising
      }
      if (kidsFw.visible) {
        const [boy, girl] = kids;
        if (boy) {
          POSE.biped(boy, t, 0, 0);
          boy.parts['arm R'].rotation.x = 2.2 + Math.sin(t * 5) * 0.5;  // waving the sparkler in circles
          boy.parts['arm R'].rotation.z = Math.cos(t * 5) * 0.4;
          boy.root.updateMatrixWorld(true);
          boy.parts['arm R'].localToWorld(hand.set(0, -0.45, 0.05));
          sparkler.position.copy(hand).y += 0.22;
          for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 1.5; near.emit(hand.x, hand.y + 0.42, hand.z, Math.cos(a) * v, Math.random() * 1.5, Math.sin(a) * v, 0.35, [1, 0.85, 0.45], 3); }
        }
        if (girl) { POSE.biped(girl, t + 1, 0, 0); girl.parts['arm L'].rotation.x = girl.parts['arm R'].rotation.x = 2.6; girl.parts['arm L'].rotation.z = -0.5; girl.parts['arm R'].rotation.z = 0.5; }  // hands over her ears
        // the fountain: a gold spray in bursts
        if ((t % 9) < 6) for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = Math.random() * 1.6; near.emit(fountain.position.x, ground + 0.2, fountain.position.z, Math.cos(a) * r, 4.5 + Math.random() * 3, Math.sin(a) * r, 1.1, k % 4 ? [1, 0.75, 0.3] : [1, 0.95, 0.8], 0.6); }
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
