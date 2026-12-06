// 村口: where the village road meets the world. A country bus stop on the main road east of the village, with a
// shelter, a bench and a sign for the bus to the city (城乡公交 · 开往南京). Wait there (E) and the green-and-white
// bus pulls in, the child gets on, the bus pulls away east, and a card offers the way into Nanjing: the
// owner's own illustrated Nanjing site (Mount Mufu, the Yangtze, the old town), opened in a new tab, or the
// way back to the village.
import * as THREE from 'three';
import {makeToon} from './toon.js';

export const CITY_URL = 'https://mufu-mount.vercel.app/';
export const STOP = {x: 50, z: -45.3, lane: -48.5, yaw: 0};  // the shelter (south side of the road) and the bus's lane

function sign(lines, w = 512, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#1f5a8a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f4f0e0'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#f4f0e0'; g.textAlign = 'center';
  lines.forEach(([t, size, y]) => { g.font = `600 ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`; g.fillText(t, w / 2, y); });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createEntrance({scene, village}) {
  const data = village.data, ground = data.nav.ground;
  const root = new THREE.Group();
  root.name = 'village entrance';
  scene.add(root);
  const mat = (c) => makeToon({kind: 'color', color: new THREE.Color(c)});
  const box = (w, h, d, m, x, y, z, parent = root) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // ---- the shelter: a blue roof on steel posts, a bench, the route board and the stop sign on its pole
  const stop = new THREE.Group();
  stop.position.set(STOP.x, ground, STOP.z);
  root.add(stop);
  const steel = mat(0x8a9298), blue = mat(0x2f6aa0), wood = mat(0x9a6b42);
  for (const x of [-1.6, 1.6]) for (const z of [-0.6, 0.6]) box(0.08, 2.4, 0.08, steel, x, 1.2, z, stop);
  const roof = box(3.6, 0.08, 1.6, blue, 0, 2.45, 0, stop);
  roof.rotation.x = -0.06;
  box(3.4, 0.06, 0.4, wood, 0, 0.45, 0.35, stop);
  box(3.4, 0.4, 0.05, wood, 0, 0.75, 0.6, stop);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({map: sign([['城乡公交', 54, 80], ['小村 → 镇上 → 南京', 40, 150], ['Bus to the city · Nanjing', 28, 212]])}));
  board.position.set(0, 1.45, 0.57);
  board.rotation.y = Math.PI;
  stop.add(board);
  const back = board.clone(); back.rotation.y = 0; back.position.z = 0.63; stop.add(back);
  box(0.06, 2.8, 0.06, steel, -2.4, 1.4, -0.7, stop);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({map: sign([['村口', 120, 150]], 256, 256)}));
  plate.position.set(-2.4, 2.75, -0.66);
  plate.rotation.y = Math.PI;
  stop.add(plate);
  data.nav.boxes.push([STOP.x, STOP.z + 0.6, 1.8, 0.1, 0, ground, ground + 1.0]);  // the bench's back

  // ---- the bus: a country bus in green and white, its door on the right (the shelter side)
  const bus = new THREE.Group();
  const white = mat(0xf2f0e8), green = mat(0x3f8a5a), glass = mat(0x2a3a44), black = mat(0x1e1e1e), yellow = mat(0xf2c24a);
  box(9.6, 1.3, 2.4, green, 0, 0.95, 0, bus);
  box(9.6, 1.05, 2.4, white, 0, 2.1, 0, bus);
  box(9.4, 0.08, 2.3, white, 0, 2.66, 0, bus);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) box(1.25, 0.78, 0.02, glass, -3.6 + i * 1.45, 2.05, s * 1.21, bus);
  box(0.02, 1.0, 2.1, glass, 4.81, 2.0, 0, bus);  // the windscreen
  box(0.02, 0.32, 1.6, mat(0x111111), 4.82, 2.62, 0, bus);
  const destination = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshBasicMaterial({map: sign([['南京 Nanjing', 120, 160]], 512, 256)}));
  destination.position.set(4.83, 2.62, 0); destination.rotation.y = Math.PI / 2; bus.add(destination);
  for (const s of [-1, 1]) box(0.05, 0.14, 0.3, yellow, 4.82, 0.75, s * 0.85, bus);
  const door = box(1.0, 1.9, 0.04, glass, 3.2, 1.25, 1.22, bus);
  const wheels = [];
  for (const x of [-3.2, 3.0]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16).rotateX(Math.PI / 2), black);
    w.position.set(x, 0.5, s * 1.1);
    bus.add(w);
    wheels.push(w);
  }
  bus.visible = false;
  bus.traverse((o) => { o.castShadow = true; });
  root.add(bus);

  // the road's direction through the stop
  const R = data.roads['main road'].pts;
  let dir = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i + 1 < R.length; i++) if (R[i][0] <= STOP.x && R[i + 1][0] >= STOP.x) dir = new THREE.Vector3(R[i + 1][0] - R[i][0], 0, R[i + 1][1] - R[i][1]).normalize();
  const busYaw = Math.atan2(-dir.z, dir.x);  // the bus model points along +x
  return {
    root, stop, bus, door, wheels, dir, busYaw,
    near: (x, z, r = 3.2) => Math.hypot(x - STOP.x, z - STOP.z) < r,
    /** the bus at distance s along the road from the stop (negative: before it) */
    place(s) {
      bus.position.set(STOP.x + dir.x * s, ground, STOP.lane + dir.z * s);
      bus.rotation.y = busYaw;
    },
  };
}
