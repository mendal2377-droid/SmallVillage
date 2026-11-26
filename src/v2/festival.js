// 过年 · Spring Festival: a switch on the calendar card. Every courtyard gate gets fresh couplets (春联), a 横批
// and the upside-down 福 on both leaves, red lanterns glow at night, fireworks bloom over the village all
// evening and firecrackers pop by day, and relatives home for the holiday walk the lanes in new clothes.
// Gate positions come from the courtyard-plot instances (same frame as kit/kit_buildings.py courtyard_plot).
import * as THREE from 'three';
import {makeRig, bakeRig, POSE} from './creatures.js';

// courtyard plot variants: width and whether a side wing pushes the gate to 0.3 W (kit_buildings.PLOTS)
const PLOTS = {home_like: [13.5, 1], grey_two: [12, 1], white_three: [12.5, 0], old_brick: [12, 1], pink_pitched: [11.5, 1],
  cream_two: [13, 1], brick_two: [11, 0], grey_pitched: [11, 1]};
const GATE_W = 3.2, GATE_H = 2.6;
const LINES = [['春回大地千山秀', '日暖神州万物荣', '万象更新'], ['天增岁月人增寿', '春满乾坤福满门', '四季平安'],
  ['一年四季行好运', '八方财宝进家门', '家和万事兴']];

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const RED = '#c8202a', GOLD = '#f4d06a', FONT = '"KaiTi", "STKaiti", "SimHei", serif';
function verticalCouplet(text) {
  return canvasTex(64, 448, (g, w, h) => {
    g.fillStyle = RED; g.fillRect(0, 0, w, h);
    g.fillStyle = GOLD; g.font = `bold 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...text].forEach((ch, i) => g.fillText(ch, w / 2, 34 + i * 60));
  });
}
const horizontal = (text) => canvasTex(320, 80, (g, w, h) => {
  g.fillStyle = RED; g.fillRect(0, 0, w, h);
  g.fillStyle = GOLD; g.font = `bold 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText([...text].join(' '), w / 2, h / 2 + 2);
});
const fuTex = () => canvasTex(128, 128, (g, w, h) => {
  g.translate(w / 2, h / 2); g.rotate(Math.PI / 4);
  g.fillStyle = RED; g.fillRect(-44, -44, 88, 88);
  g.rotate(-Math.PI / 4 + Math.PI);  // 福倒了: the character upside down (福到了)
  g.fillStyle = '#1a1208'; g.font = `bold 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('福', 0, 4);
});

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
    const [W, wing] = v, gx = wing ? W * 0.3 : W * 0.5;
    for (const r of list) {
      if (!(r[4] || r[5] || r[6])) continue;  // hidden instances
      // plot local (Blender x, y) -> three.js: (x * sx, 0, -y * sy), rotated about Y, then moved
      const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r[3], 0)),
        new THREE.Vector3(1, 1, 1));
      const local = new THREE.Vector3(gx * r[4], 0, 0.36);
      gates.push({m, local, flip: r[4] < 0});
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
  function decal(tex, w, h, offsets, list = gates) {
    const mat = new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide});
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), mat, list.length * offsets.length);
    const m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    let k = 0;
    for (const g of list) for (const [dx, y, rz] of offsets) {
      tmp.makeRotationZ(rz || 0).setPosition(g.local.x + dx, y, g.local.z);
      mesh.setMatrixAt(k++, m4.multiplyMatrices(g.m, tmp));
    }
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }
  const pair = LINES[0];
  decal(verticalCouplet(pair[0]), 0.32, 2.0, [[-GATE_W / 2 - 0.3, 1.35]]);
  decal(verticalCouplet(pair[1]), 0.32, 2.0, [[GATE_W / 2 + 0.3, 1.35]]);
  decal(horizontal(pair[2]), 1.9, 0.42, [[0, GATE_H + 0.35]]);
  decal(fuTex(), 0.62, 0.62, [[-GATE_W / 4, GATE_H * 0.6], [GATE_W / 4, GATE_H * 0.6]]);
  const pair2 = LINES[1];
  decal(verticalCouplet(pair2[0]), 0.26, 1.85, [[-0.88, 1.2]], doors);
  decal(verticalCouplet(pair2[1]), 0.26, 1.85, [[0.88, 1.2]], doors);
  decal(horizontal(pair2[2]), 1.4, 0.3, [[0, 2.62]], doors);
  decal(fuTex(), 0.45, 0.45, [[0, 1.55]], doors);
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
  { const m4 = new THREE.Matrix4(), v = new THREE.Vector3(); for (let i = 0; i < lanterns.count; i++) { lanterns.getMatrixAt(i, m4); lanternPos.push(v.setFromMatrixPosition(m4).clone()); } }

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
    for (let k = 0; k < 30 && !g; k++) {
      const q = lanternPos[Math.floor(Math.random() * lanternPos.length)];
      const d = q && Math.hypot(q.x - camera.position.x, q.z - camera.position.z);
      if (d > 40 && d < 220) g = q;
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
  if (new URLSearchParams(location.search).has('festival')) set(true);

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
