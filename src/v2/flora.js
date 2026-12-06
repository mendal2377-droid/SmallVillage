// Village flowers and small plants, scattered around the player at run time (like the crops) and following the
// calendar: each kind has the months it is there (green) and the months it blooms. Hollyhocks, four o'clocks,
// balsams, roses and morning glories by the walls and gates; dandelions, 二月兰, cosmos, wild chrysanthemums
// and foxtail grass along the road shoulders and under the poplar rows; pots in the home courtyard; and a few
// flowering trees among the houses (peach, pear and the purple paulownia that marks a Henan spring).
// Plants are small procedural meshes with vertex colours, painted by the toon shader and moved by the wind.
import * as THREE from 'three';
import {makeToon} from './toon.js';
import {inside} from './fishing.js';
import {inGarden} from './garden.js';

const CELL = 25;

function hash(i, j, k = 0) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const inMonths = (m, [a, b]) => (a <= b ? m >= a && m <= b : m >= a || m <= b);

// ---------------------------------------------------------------- a tiny geometry builder (non-indexed, vertex colours)

class Builder {
  constructor(seed) { this.pos = []; this.nor = []; this.col = []; this.seed = seed; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  add(geo, matrix, color) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrix);
    g.computeVertexNormals();
    const c = new THREE.Color(color);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r, c.g, c.b);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1.set(sx, sy, sz)).clone();
const GREEN = 0x4f7a2c, DARK = 0x355a22, PALE = 0x7a9a3c;

function stem(b, x, z, h, color = GREEN, lean = 0, dir = 0, r = 0.009) {
  b.add(new THREE.CylinderGeometry(r * 0.7, r, h, 4).translate(0, h / 2, 0), mat4(x, 0, z, lean * Math.cos(dir), 0, lean * Math.sin(dir)), color);
}
function blob(b, x, y, z, r, color, sx = 1, sy = 1, sz = 1) { b.add(new THREE.IcosahedronGeometry(r, 0), mat4(x, y, z, 0, b.rnd() * 6, 0, sx, sy, sz), color); }
function disc(b, x, y, z, r, color, tilt = 0.3, dir = 0) { b.add(new THREE.CylinderGeometry(r, r * 0.85, r * 0.22, 7), mat4(x, y, z, tilt * Math.cos(dir), 0, tilt * Math.sin(dir)), color); }
function leaf(b, x, y, z, len, w, color, yaw, pitch) {
  b.add(new THREE.PlaneGeometry(w, len).translate(0, len / 2, 0), mat4(x, y, z, pitch, yaw, 0), color);
}

// ---------------------------------------------------------------- the kinds of plants (built bloom: true / false)

const build = {
  hollyhock: (petal) => (b, bloom) => {
    const n = 2 + Math.floor(b.rnd() * 2);
    for (let k = 0; k < n; k++) {
      const x = (b.rnd() - 0.5) * 0.3, z = (b.rnd() - 0.5) * 0.15, h = 1.3 + b.rnd() * 0.6;
      stem(b, x, z, h, GREEN, 0.06, b.rnd() * 6, 0.014);
      for (let i = 0; i < 4; i++) leaf(b, x, 0.15 + i * 0.25, z, 0.22, 0.2, DARK, b.rnd() * 6, 1.0);
      // big open cups all the way up the top half, buds at the tip
      if (bloom) for (let i = 0; i < 10; i++) disc(b, x + Math.sin(i * 2.4) * 0.07, h * (0.45 + i * 0.05), z + Math.cos(i * 2.4) * 0.07, 0.085 - i * 0.005, petal, 1.35, i * 2.4);
      else blob(b, x, h, z, 0.03, PALE);
    }
  },
  bush: (petal, size = 0.55, dots = 22, dot = 0.03) => (b, bloom) => {
    blob(b, 0, size * 0.55, 0, size * 0.6, DARK, 1, 0.85, 1);
    blob(b, size * 0.25, size * 0.45, 0.1, size * 0.4, GREEN);
    if (bloom) for (let i = 0; i < dots; i++) {
      const a = b.rnd() * 6.28, e = b.rnd() * 1.2, r = size * 0.62;
      blob(b, Math.cos(a) * Math.cos(e) * r, size * 0.55 + Math.sin(e) * r * 0.85, Math.sin(a) * Math.cos(e) * r, dot, petal);
    }
  },
  balsam: (petal) => (b, bloom) => {
    for (let k = 0; k < 4; k++) {
      const x = (b.rnd() - 0.5) * 0.25, z = (b.rnd() - 0.5) * 0.25, h = 0.35 + b.rnd() * 0.15;
      stem(b, x, z, h, 0x6a8a3a, 0.15, b.rnd() * 6, 0.012);
      for (let i = 0; i < 3; i++) leaf(b, x, h * (0.4 + i * 0.2), z, 0.12, 0.05, GREEN, b.rnd() * 6, 0.9);
      if (bloom) for (let i = 0; i < 3; i++) blob(b, x + (b.rnd() - 0.5) * 0.06, h * (0.5 + i * 0.18), z + (b.rnd() - 0.5) * 0.06, 0.028, petal);
    }
  },
  rose: (petal) => (b, bloom) => {
    blob(b, 0, 0.35, 0, 0.36, DARK, 1, 0.9, 1);
    for (let i = 0; i < 5; i++) stem(b, (b.rnd() - 0.5) * 0.3, (b.rnd() - 0.5) * 0.3, 0.7 + b.rnd() * 0.2, DARK, 0.25, b.rnd() * 6, 0.01);
    if (bloom) for (let i = 0; i < 9; i++) {
      const a = b.rnd() * 6.28;
      blob(b, Math.cos(a) * 0.3, 0.45 + b.rnd() * 0.3, Math.sin(a) * 0.3, 0.045, petal, 1, 0.8, 1);
    }
  },
  vine: (petal) => (b, bloom) => {
    // a morning glory climbing the wall (the plant's +Z faces away from the wall)
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * 0.35 + (b.rnd() - 0.5) * 0.1, top = 1.2 + b.rnd() * 0.7;
      b.add(new THREE.CylinderGeometry(0.006, 0.008, top, 3).translate(0, top / 2, 0), mat4(x, 0, 0.03, 0, 0, (b.rnd() - 0.5) * 0.3), DARK);
      for (let y = 0.2; y < top; y += 0.12) {
        const lx = x + Math.sin(y * 9 + k) * 0.12;
        leaf(b, lx, y, 0.05, 0.1, 0.1, b.rnd() < 0.5 ? GREEN : DARK, (b.rnd() - 0.5) * 0.8, -0.2);
        if (bloom && b.rnd() < 0.35) {
          b.add(new THREE.ConeGeometry(0.045, 0.07, 6).rotateX(-Math.PI / 2), mat4(lx + 0.04, y + 0.03, 0.09), petal);
          blob(b, lx + 0.04, y + 0.03, 0.06, 0.012, 0xf4f0e8);
        }
      }
    }
  },
  iris: (b, bloom) => {
    for (let i = 0; i < 9; i++) leaf(b, (b.rnd() - 0.5) * 0.2, 0, (b.rnd() - 0.5) * 0.2, 0.45 + b.rnd() * 0.15, 0.035, GREEN, b.rnd() * 6, 0.15 + b.rnd() * 0.2);
    if (bloom) for (let k = 0; k < 4; k++) {
      const x = (b.rnd() - 0.5) * 0.25, z = (b.rnd() - 0.5) * 0.25, h = 0.5 + b.rnd() * 0.15;
      stem(b, x, z, h, GREEN, 0.05, b.rnd() * 6, 0.006);
      blob(b, x, h + 0.03, z, 0.045, 0x6a48c8, 1, 1.3, 1);
      blob(b, x, h, z, 0.03, 0xe8d050, 1.2, 0.5, 1.2);
    }
  },
  peony: (b, bloom) => {
    blob(b, 0, 0.35, 0, 0.38, GREEN, 1.1, 0.75, 1.1);
    blob(b, 0.15, 0.3, -0.1, 0.3, DARK);
    if (bloom) for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + b.rnd() * 0.4;
      blob(b, Math.cos(a) * 0.3, 0.55 + b.rnd() * 0.12, Math.sin(a) * 0.3, 0.085, i % 3 ? 0xf2a0c0 : 0xe05888, 1, 0.8, 1);
    }
  },
  cockscomb: (b, bloom) => {
    for (let k = 0; k < 3; k++) {
      const x = (b.rnd() - 0.5) * 0.25, z = (b.rnd() - 0.5) * 0.25, h = 0.4 + b.rnd() * 0.2;
      stem(b, x, z, h, 0x6a7a2a, 0.08, b.rnd() * 6, 0.014);
      leaf(b, x, h * 0.3, z, 0.15, 0.06, GREEN, b.rnd() * 6, 0.9);
      if (bloom) blob(b, x, h + 0.04, z, 0.07, 0xb8142c, 1.4, 0.8, 0.5);
    }
  },
  sunflower: (b, bloom) => {
    const h = 1.6 + b.rnd() * 0.4;
    stem(b, 0, 0, h, 0x5a7a2a, 0.04, 0, 0.022);
    for (let i = 0; i < 5; i++) leaf(b, 0, 0.3 + i * 0.25, 0, 0.26, 0.24, GREEN, i * 2.2, 1.1);
    if (bloom) {
      disc(b, 0, h, 0.06, 0.2, 0xf0b81c, 1.2, Math.PI / 2);
      disc(b, 0, h, 0.09, 0.11, 0x5a3a18, 1.2, Math.PI / 2);
    } else blob(b, 0, h, 0.04, 0.08, PALE);
  },
  tuft: (petal, h = 0.3, n = 10, dot = 0.02, leafC = GREEN) => (b, bloom) => {
    for (let i = 0; i < 6; i++) leaf(b, 0, 0, 0, 0.14 + b.rnd() * 0.08, 0.04, leafC, b.rnd() * 6, 1.15);
    for (let k = 0; k < n; k++) {
      const x = (b.rnd() - 0.5) * 0.3, z = (b.rnd() - 0.5) * 0.3, hh = h * (0.6 + b.rnd() * 0.6);
      stem(b, x, z, hh, leafC, 0.15, b.rnd() * 6, 0.005);
      if (bloom) disc(b, x, hh, z, dot, petal, 0.2, b.rnd() * 6);
    }
  },
  cosmos: (petal) => (b, bloom) => {
    for (let k = 0; k < 5; k++) {
      const x = (b.rnd() - 0.5) * 0.4, z = (b.rnd() - 0.5) * 0.4, h = 0.7 + b.rnd() * 0.5;
      stem(b, x, z, h, 0x6a9a3a, 0.12, b.rnd() * 6, 0.006);
      for (let i = 0; i < 3; i++) leaf(b, x, h * (0.3 + i * 0.2), z, 0.1, 0.02, GREEN, b.rnd() * 6, 0.9);
      if (bloom) { disc(b, x, h, z, 0.05, petal, 0.35, b.rnd() * 6); blob(b, x, h + 0.01, z, 0.013, 0xe8b020); }
    }
  },
  foxtail: (b, bloom) => {
    for (let k = 0; k < 9; k++) {
      const x = (b.rnd() - 0.5) * 0.35, z = (b.rnd() - 0.5) * 0.35, h = 0.35 + b.rnd() * 0.3, d = b.rnd() * 6;
      stem(b, x, z, h, 0x7a9a40, 0.3, d, 0.004);
      leaf(b, x, 0, z, 0.2, 0.025, GREEN, b.rnd() * 6, 0.7);
      if (bloom) b.add(new THREE.CapsuleGeometry(0.014, 0.07, 2, 4).translate(0, h + 0.03, 0), mat4(x, 0, z, 0.3 * Math.cos(d), 0, 0.3 * Math.sin(d)), 0xb8b878);
    }
  },
  pot: (petal) => (b, bloom) => {
    b.add(new THREE.CylinderGeometry(0.16, 0.11, 0.24, 9).translate(0, 0.12, 0), mat4(0, 0, 0), 0xa0502c);
    blob(b, 0, 0.36, 0, 0.17, DARK, 1, 0.8, 1);
    if (bloom) for (let i = 0; i < 10; i++) { const a = i * 0.63; blob(b, Math.cos(a) * 0.14, 0.4 + (i % 3) * 0.05, Math.sin(a) * 0.14, 0.04, petal); }
  },
  wintersweet: (b, bloom) => {
    // 腊梅: a multi-stemmed shrub of grey-brown wands, side twigs angled up, small waxy pale-yellow cups along
    // the bare wood in the coldest weeks (no leaves while it flowers)
    const WOOD = 0x6a5a48, TWIG = 0x7a6a56, PETAL = 0xf3dc6a, HEART = 0x8a4a2a;
    const flower = (x, y, z) => {
      for (let i = 0; i < 5; i++) leaf(b, x, y, z, 0.022, 0.016, PETAL, i * 1.257 + b.rnd() * 0.3, 0.7 + b.rnd() * 0.3);
      blob(b, x, y + 0.008, z, 0.006, HEART);
    };
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.283 + b.rnd() * 0.5, lean = 0.12 + b.rnd() * 0.22, h = 1.2 + b.rnd() * 0.6;
      const bx = Math.cos(a) * 0.06, bz = Math.sin(a) * 0.06;
      b.add(new THREE.CylinderGeometry(0.008, 0.016, h, 5).translate(0, h / 2, 0), mat4(bx, 0, bz, lean * Math.sin(a), 0, -lean * Math.cos(a)), WOOD);
      const tip = (t) => [bx + Math.sin(lean) * Math.cos(a) * h * t, Math.cos(lean) * h * t, bz + Math.sin(lean) * Math.sin(a) * h * t];
      for (let j = 0; j < 4; j++) {
        const t = 0.35 + j * 0.17, [x, y, z] = tip(t), d = a + (b.rnd() - 0.5) * 2.2, L = 0.25 + b.rnd() * 0.25;
        b.add(new THREE.CylinderGeometry(0.004, 0.007, L, 4).translate(0, L / 2, 0), mat4(x, y, z, 0.7 * Math.sin(d), 0, -0.7 * Math.cos(d)), TWIG);
        if (bloom) for (let f = 0; f < 3; f++) {
          const u = 0.3 + f * 0.3;
          flower(x + Math.sin(0.7) * Math.cos(d) * L * u, y + Math.cos(0.7) * L * u, z + Math.sin(0.7) * Math.sin(d) * L * u);
        }
      }
      if (bloom) for (let f = 0; f < 5; f++) { const [x, y, z] = tip(0.3 + f * 0.15); flower(x + 0.02, y, z); }
    }
  },
  dryStalks: (b) => {
    // last summer's hollyhock and sunflower stalks left standing by the wall: brown, bent, a few seed heads
    for (let k = 0; k < 5; k++) {
      const x = (b.rnd() - 0.5) * 0.5, z = (b.rnd() - 0.5) * 0.2, h = 0.9 + b.rnd() * 0.8, d = b.rnd() * 6;
      stem(b, x, z, h, k % 2 ? 0x8a7258 : 0x6e5a44, 0.08 + b.rnd() * 0.25, d, 0.01);
      for (let i = 0; i < 3; i++) leaf(b, x, h * (0.3 + i * 0.2), z, 0.12, 0.08, 0x9a8460, b.rnd() * 6, 1.6 + b.rnd() * 0.5);
      if (b.rnd() < 0.5) blob(b, x, h, z, 0.035, 0x5a4632, 1, 0.6, 1);
    }
  },
  tree: (bloomC, leafC, bareOK = true) => (b, state) => {
    // a small village tree: a crooked trunk, a few limbs and a rounded crown; state 'bloom' | 'leaf' | 'bare'
    const h = 2.4 + b.rnd() * 0.8;
    b.add(new THREE.CylinderGeometry(0.08, 0.13, h, 6).translate(0, h / 2, 0), mat4(0, 0, 0, 0.05, 0, 0.04), 0x5a4632);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + b.rnd();
      b.add(new THREE.CylinderGeometry(0.03, 0.06, 1.2, 5).translate(0, 0.6, 0), mat4(0, h * 0.75, 0, 0.7 * Math.cos(a), 0, 0.7 * Math.sin(a)), 0x5a4632);
    }
    if (state === 'bare' && bareOK) return;
    const c = state === 'bloom' ? bloomC : leafC;
    for (let i = 0; i < 7; i++) {
      const a = b.rnd() * 6.28, r = 0.6 + b.rnd() * 0.6;
      blob(b, Math.cos(a) * r, h + 0.3 + b.rnd() * 0.9, Math.sin(a) * r, 0.55 + b.rnd() * 0.3, c, 1, 0.8, 1);
    }
    if (state === 'bloom' && leafC) for (let i = 0; i < 3; i++) blob(b, (b.rnd() - 0.5) * 1.2, h + 0.5 + b.rnd() * 0.6, (b.rnd() - 0.5) * 1.2, 0.35, leafC);
  },
};

// ---- by the water, in the fields and the kitchen gardens (Phase 10 detail pass)
const SOIL = 0x7a5a3e, SOIL_D = 0x5e4430;
function bed(b, w = 1.3, d = 0.8) { b.add(new THREE.BoxGeometry(w, 0.1, d).translate(0, 0.05, d / 2 + 0.1), mat4(0, 0, 0), SOIL); }
Object.assign(build, {
  reed: (color, plume) => (b, bloom) => {
    for (let k = 0; k < 16; k++) {
      const x = (b.rnd() - 0.5) * 0.7, z = (b.rnd() - 0.5) * 0.7, h = 1.5 + b.rnd() * 0.9, d = b.rnd() * 6;
      stem(b, x, z, h, color, 0.08 + b.rnd() * 0.12, d, 0.008);
      for (let i = 0; i < 2; i++) leaf(b, x, h * (0.3 + i * 0.25), z, 0.45, 0.035, color, b.rnd() * 6, 0.9 + b.rnd() * 0.4);
      if (bloom) b.add(new THREE.CapsuleGeometry(0.05, 0.22, 2, 5).translate(0, h + 0.1, 0), mat4(x, 0, z, 0.35 * Math.cos(d), 0, 0.35 * Math.sin(d)), plume);
    }
  },
  cattail: (b, bloom) => {
    for (let i = 0; i < 12; i++) leaf(b, (b.rnd() - 0.5) * 0.4, 0, (b.rnd() - 0.5) * 0.4, 1.1 + b.rnd() * 0.5, 0.045, i % 2 ? GREEN : DARK, b.rnd() * 6, 0.08 + b.rnd() * 0.15);
    if (bloom) for (let k = 0; k < 4; k++) {
      const x = (b.rnd() - 0.5) * 0.3, z = (b.rnd() - 0.5) * 0.3, h = 1.2 + b.rnd() * 0.4;
      stem(b, x, z, h + 0.15, GREEN, 0.05, b.rnd() * 6, 0.007);
      b.add(new THREE.CapsuleGeometry(0.03, 0.2, 2, 6).translate(0, h, 0), mat4(x, 0, z), 0x6a4020);
    }
  },
  lotus: (b, bloom) => {
    // round pads floating and a few raised on stalks, a pink flower or a seed head in summer
    for (let k = 0; k < 6; k++) {
      const x = (b.rnd() - 0.5) * 2.2, z = (b.rnd() - 0.5) * 2.2, r = 0.22 + b.rnd() * 0.18;
      const up = k < 2 ? 0.35 + b.rnd() * 0.4 : 0;
      if (up) stem(b, x, z, up, 0x5a8a34, 0.1, b.rnd() * 6, 0.008);
      b.add(new THREE.CylinderGeometry(r, r * (up ? 0.5 : 1), up ? 0.08 : 0.012, 12).translate(0, up + 0.01, 0), mat4(x, 0, z, (b.rnd() - 0.5) * 0.3, 0, (b.rnd() - 0.5) * 0.3), k % 2 ? 0x4f8a3a : 0x3f7a30);
    }
    if (bloom) for (let k = 0; k < 2; k++) {
      const x = (b.rnd() - 0.5) * 1.4, z = (b.rnd() - 0.5) * 1.4, h = 0.55 + b.rnd() * 0.3;
      stem(b, x, z, h, 0x5a8a34, 0.05, b.rnd() * 6, 0.008);
      for (let i = 0; i < 8; i++) leaf(b, x, h, z, 0.13, 0.07, i % 2 ? 0xf2a6c4 : 0xe8829e, i * 0.785, 0.45 + (i % 2) * 0.25);
      blob(b, x, h + 0.04, z, 0.035, 0xe8d050, 1.2, 0.6, 1.2);
    }
  },
  washStone: (b) => {
    b.add(new THREE.BoxGeometry(0.9, 0.12, 0.55).translate(0, 0.06, 0), mat4(0, 0, 0, 0, 0.1, 0), 0x9a9890);
    b.add(new THREE.BoxGeometry(0.75, 0.1, 0.5).translate(0, -0.1, 0.45), mat4(0, 0, 0, 0, -0.08, 0), 0x8a8880);
  },
  ridge: (soil, grass) => (b) => {
    // a field ridge (田埂): a low earth bank along the parcel edge with grass on its crown
    b.add(new THREE.CylinderGeometry(0.3, 0.3, 3.05, 6, 1).rotateZ(Math.PI / 2).scale(1, 0.42, 1).translate(0, 0.0, 0), mat4(0, 0, 0), soil);
    for (let i = 0; i < 9; i++) leaf(b, (b.rnd() - 0.5) * 2.9, 0.12, (b.rnd() - 0.5) * 0.15, 0.12 + b.rnd() * 0.1, 0.05, grass, b.rnd() * 6, 0.9 + b.rnd() * 0.5);
  },
  strawStack: (b) => {
    b.add(new THREE.CylinderGeometry(1.5, 1.7, 1.6, 12).translate(0, 0.8, 0), mat4(0, 0, 0), 0xcfae62);
    b.add(new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 1.6, 0), mat4(0, 0, 0), 0xd8ba70);
    b.add(new THREE.CylinderGeometry(1.52, 1.52, 0.12, 12).translate(0, 1.0, 0), mat4(0, 0, 0), 0xa88a48);
    b.add(new THREE.ConeGeometry(0.4, 0.5, 8).translate(0, 2.85, 0), mat4(0, 0, 0), 0xa88a48);
  },
  scarecrow: (b) => {
    stem(b, 0, 0, 1.8, 0x6a4a30, 0, 0, 0.03);
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 4).rotateZ(Math.PI / 2).translate(0, 1.35, 0), mat4(0, 0, 0), 0x6a4a30);
    b.add(new THREE.BoxGeometry(0.5, 0.55, 0.22).translate(0, 1.2, 0), mat4(0, 0, 0), 0x3a5a8a);
    blob(b, 0, 1.65, 0, 0.14, 0xd8c08a);
    b.add(new THREE.ConeGeometry(0.32, 0.18, 10).translate(0, 1.8, 0), mat4(0, 0, 0), 0xc8a050);
    for (const s_ of [-1, 1]) leaf(b, s_ * 0.6, 1.0, 0, 0.35, 0.12, 0xb03030, 0, 0.1);
  },
  scallions: (b) => {
    bed(b);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) stem(b, -0.55 + i * 0.14, 0.25 + r * 0.18, 0.3 + b.rnd() * 0.15, 0x4f9a3a, 0.08, b.rnd() * 6, 0.012);
  },
  cabbages: (b) => {
    bed(b);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const x = -0.45 + i * 0.3, z = 0.35 + r * 0.32;
      blob(b, x, 0.18, z, 0.15, 0xb8d080, 0.9, 1.3, 0.9);
      for (let k = 0; k < 4; k++) leaf(b, x, 0.1, z, 0.16, 0.14, 0x6a9a40, k * 1.57 + b.rnd(), 1.1);
    }
  },
  beans: (b, bloom) => {
    bed(b);
    for (const [x, z] of [[-0.45, 0.35], [-0.45, 0.75], [0.45, 0.35], [0.45, 0.75]]) {
      b.add(new THREE.CylinderGeometry(0.01, 0.014, 1.9, 4).translate(0, 0.95, 0), mat4(x, 0, z, (0.55 - z) * 0.3, 0, -x * 0.25), 0x8a7050);
      for (let y = 0.2; y < 1.6; y += 0.14) leaf(b, x * (1 - y / 4) + (b.rnd() - 0.5) * 0.1, y, z + (0.55 - z) * y / 5, 0.1, 0.09, b.rnd() < 0.5 ? GREEN : DARK, b.rnd() * 6, 1.0);
      if (bloom) for (let y = 0.5; y < 1.4; y += 0.3) leaf(b, x * 0.9, y, z, 0.16, 0.02, 0x6a8a3a, b.rnd() * 6, 0.2);
    }
  },
  chillies: (b, bloom) => {
    bed(b);
    for (let i = 0; i < 6; i++) {
      const x = -0.45 + (i % 3) * 0.45, z = 0.35 + Math.floor(i / 3) * 0.38;
      blob(b, x, 0.28, z, 0.17, DARK, 1, 0.9, 1);
      if (bloom) for (let k = 0; k < 6; k++) b.add(new THREE.ConeGeometry(0.018, 0.08, 5).rotateX(Math.PI), mat4(x + (b.rnd() - 0.5) * 0.25, 0.25 + b.rnd() * 0.15, z + (b.rnd() - 0.5) * 0.25), 0xd82020);
    }
  },
});

// sites: wall (by walls and gates), yard (the home courtyard), shoulder (road edges), under (under the poplar rows), tree
const SPECIES = [
  {id: 'hollyhock pink', zh: '蜀葵', at: {wall: 2}, present: [4, 10], bloom: [5, 7], make: build.hollyhock(0xe9779e)},
  {id: 'hollyhock red', zh: '蜀葵', at: {wall: 1}, present: [4, 10], bloom: [5, 7], make: build.hollyhock(0xc8283a)},
  {id: 'hollyhock white', zh: '蜀葵', at: {wall: 1}, present: [4, 10], bloom: [5, 7], make: build.hollyhock(0xf2ece0)},
  {id: 'four o\'clock', zh: '紫茉莉', at: {wall: 3, yard: 1}, present: [5, 10], bloom: [6, 10], make: build.bush(0xd02080)},
  {id: 'balsam', zh: '凤仙花', at: {wall: 2, yard: 2}, present: [5, 9], bloom: [6, 9], make: build.balsam(0xef5f8c)},
  {id: 'rose', zh: '月季', at: {wall: 2, yard: 2}, present: [3, 11], bloom: [4, 10], make: build.rose(0xc81e3c)},
  {id: 'rose pink', zh: '月季', at: {wall: 1, yard: 1}, present: [3, 11], bloom: [4, 10], make: build.rose(0xf08aa8)},
  {id: 'morning glory', zh: '牵牛花', at: {wall: 2}, present: [5, 10], bloom: [6, 10], make: build.vine(0x6a5ae0), facing: true},
  {id: 'morning glory pink', zh: '牵牛花', at: {wall: 1}, present: [5, 10], bloom: [6, 10], make: build.vine(0xe060b0), facing: true},
  {id: 'iris', zh: '鸢尾', at: {wall: 2, yard: 1}, present: [3, 8], bloom: [4, 5], make: build.iris},
  {id: 'peony', zh: '芍药', at: {yard: 2, wall: 1}, present: [3, 9], bloom: [4, 5], make: build.peony},
  {id: 'cockscomb', zh: '鸡冠花', at: {yard: 1, wall: 1}, present: [6, 10], bloom: [7, 10], make: build.cockscomb},
  {id: 'sunflower', zh: '向日葵', at: {wall: 1}, present: [5, 9], bloom: [7, 9], make: build.sunflower},
  {id: 'dandelion', zh: '蒲公英', at: {shoulder: 3, under: 2}, present: [3, 10], bloom: [3, 5], make: build.tuft(0xf2c41c, 0.12, 5, 0.022)},
  {id: 'february orchid', zh: '二月兰', at: {under: 6, shoulder: 1}, present: [2, 5], bloom: [3, 4], make: build.tuft(0x9a78d8, 0.32, 12, 0.02)},
  {id: 'wild chrysanthemum', zh: '野菊', at: {shoulder: 3, under: 1}, present: [5, 11], bloom: [9, 11], make: build.tuft(0xf0c020, 0.4, 14, 0.018)},
  {id: 'cosmos pink', zh: '格桑花', at: {shoulder: 2}, present: [5, 10], bloom: [6, 10], make: build.cosmos(0xf08ab8)},
  {id: 'cosmos magenta', zh: '格桑花', at: {shoulder: 1}, present: [5, 10], bloom: [6, 10], make: build.cosmos(0xc8207a)},
  {id: 'cosmos white', zh: '格桑花', at: {shoulder: 1}, present: [5, 10], bloom: [6, 10], make: build.cosmos(0xf6f0ec)},
  {id: 'bindweed', zh: '打碗花', at: {shoulder: 3, under: 1}, present: [4, 9], bloom: [5, 8], make: build.tuft(0xf4c0d8, 0.18, 7, 0.032, 0x5f8a34)},
  {id: 'vetch', zh: '野豌豆', at: {shoulder: 2, under: 2}, present: [3, 7], bloom: [4, 6], make: build.tuft(0x8a3ab8, 0.28, 12, 0.016, 0x5a8a30)},
  {id: 'foxtail', zh: '狗尾草', at: {shoulder: 4, under: 2}, present: [6, 10], bloom: [7, 10], make: build.foxtail},
  {id: 'chrysanthemum pot', zh: '菊花', at: {yard: 2}, present: [9, 12], bloom: [10, 11], make: build.pot(0xf0c030)},
  {id: 'chrysanthemum pot white', zh: '菊花', at: {yard: 1}, present: [9, 12], bloom: [10, 11], make: build.pot(0xf4efe4)},
  {id: 'dry stalks', zh: '枯秆', at: {wall: 1.2}, present: [11, 3], bloom: [11, 3], make: build.dryStalks},
  {id: 'wintersweet', zh: '腊梅', at: {yard: 0.6, wall: 0.15}, present: [1, 12], bloom: [12, 2], make: build.wintersweet},
  {id: 'paulownia', zh: '泡桐', tree: true, scale: 2.6, at: {tree: 3}, present: [1, 12], bloom: [4, 4], leaf: [5, 10], make: build.tree(0xa98ad8, null)},
  {id: 'peach', zh: '桃花', tree: true, scale: 1.2, at: {tree: 2}, present: [1, 12], bloom: [3, 4], leaf: [5, 10], make: build.tree(0xf2a2c0, 0x6a9a3a)},
  {id: 'reed', zh: '芦苇', at: {bank: 6}, present: [4, 11], bloom: [8, 11], make: build.reed(0x6a9a40, 0xd8c8a8)},
  {id: 'reed dry', zh: '芦苇', at: {bank: 6}, present: [12, 3], bloom: [12, 3], make: build.reed(0xb8a070, 0xe0d4b8)},
  {id: 'cattail', zh: '香蒲', at: {bank: 3}, present: [4, 10], bloom: [6, 9], make: build.cattail},
  {id: 'wash stone', zh: '洗衣石', at: {bank: 0.35}, present: [1, 12], bloom: [1, 12], make: build.washStone},
  {id: 'lotus', zh: '荷花', at: {water: 1}, present: [5, 10], bloom: [6, 8], make: build.lotus},
  {id: 'ridge', zh: '田埂', facing: true, at: {ridge: 100}, present: [3, 11], bloom: [3, 11], make: build.ridge(0x7e6040, 0x6a9a40)},
  {id: 'ridge dry', zh: '田埂', facing: true, at: {ridge: 100}, present: [12, 2], bloom: [12, 2], make: build.ridge(0x7a5c40, 0xb0a070)},
  {id: 'straw stack', zh: '麦秸垛', at: {ridge: 0.5}, present: [6, 3], bloom: [6, 3], make: build.strawStack},
  {id: 'scarecrow', zh: '稻草人', at: {ridge: 0.25}, present: [3, 6], bloom: [3, 6], make: build.scarecrow},
  {id: 'scallions', zh: '大葱', facing: true, at: {wall: 0.5}, present: [1, 12], bloom: [1, 12], make: build.scallions},
  {id: 'cabbages', zh: '白菜', facing: true, at: {wall: 0.5}, present: [9, 1], bloom: [9, 1], make: build.cabbages},
  {id: 'beans', zh: '豆角', facing: true, at: {wall: 0.5}, present: [5, 9], bloom: [6, 9], make: build.beans},
  {id: 'chillies', zh: '辣椒', facing: true, at: {wall: 0.35}, present: [6, 10], bloom: [7, 10], make: build.chillies},
  {id: 'pear', zh: '梨花', tree: true, scale: 1.4, at: {tree: 2}, present: [1, 12], bloom: [3, 4], leaf: [5, 10], make: build.tree(0xf8f6ee, 0x5f8a34)},
];
// how often a site carries a plant at all
// a share of "nothing" in each kind of site, so a season with few plants is sparse rather than repetitive
const EMPTY = {wall: 2, yard: 2.5, shoulder: 1, under: 1, tree: 0, bank: 0, water: 0, ridge: 0};
const DENSITY = {wall: 0.42, yard: 0.75, shoulder: 0.3, under: 0.4, tree: 1, bank: 0.75, water: 0.5, ridge: 1};

export function createFlora(scene, village, crops) {
  const data = village.data, ground = data.nav.ground;
  const HOME = [-37.2, 101.8, -24.8, 117.3];
  const ponds = Object.values(data.pondShapes || {}).map((p) => p.outline);

  // ---- box grid for "is this point inside something"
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
    if ((b[6] ?? 100) < ground + 0.3) return false;  // kerbs and steps do not count
    const c = Math.cos(b[4]), s = Math.sin(b[4]);
    const lx = c * (x - b[0]) - s * (z - b[1]), lz = s * (x - b[0]) + c * (z - b[1]);
    return Math.abs(lx) < b[2] + pad && Math.abs(lz) < b[3] + pad;
  });
  const wet = (x, z) => ponds.some((o) => inside([x, z], o));
  // roofs, slabs and eaves of the hand-built home quarter (the old home and its neighbours), rasterised once onto a
  // 0.5 m grid: nothing grows under them (its walls are in nav.boxes, but its roofs are only in the model)
  const roofs = new Set();
  {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !/home quarter/.test(o.name)) return;
      o.updateMatrixWorld(true);
      const P = o.geometry.attributes.position, idx = o.geometry.index;
      const tri = idx ? idx.count / 3 : P.count / 3;
      for (let t = 0; t < tri; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        a.fromBufferAttribute(P, i0).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(P, i1).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(P, i2).applyMatrix4(o.matrixWorld);
        if (Math.min(a.y, b.y, c.y) < ground + 1.2) continue;
        n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
        if (Math.abs(n.y) < 0.4 * n.length()) continue;  // walls do not cover anything
        for (let gx = Math.floor(Math.min(a.x, b.x, c.x) * 2); gx <= Math.floor(Math.max(a.x, b.x, c.x) * 2); gx++)
          for (let gz = Math.floor(Math.min(a.z, b.z, c.z) * 2); gz <= Math.floor(Math.max(a.z, b.z, c.z) * 2); gz++) roofs.add(gx * 100003 + gz);
      }
    });
  }
  const underRoof = (x, z, r = 1) => {
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (roofs.has((Math.floor(x * 2) + dx) * 100003 + Math.floor(z * 2) + dz)) return true;
    return false;
  };
  const inRect = (r, x, z, pad = 0.25) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
  const covered = (x, z) => underRoof(x, z) ||
    (data.nav.shelters || []).some((s) => inRect(s.rect, x, z)) ||
    (data.nav.surfaces || []).some((s) => s.height > ground + 1.2 && inRect(s.rect, x, z)) ||
    (bgrid.get(Math.floor(x / 10) * 100003 + Math.floor(z / 10)) || []).some((b) => {
      if ((b[5] ?? -100) < ground + 1.2) return false;  // only beams, slabs and eaves overhead
      const c = Math.cos(b[4]), s = Math.sin(b[4]);
      const lx = c * (x - b[0]) - s * (z - b[1]), lz = s * (x - b[0]) + c * (z - b[1]);
      return Math.abs(lx) < b[2] + 0.3 && Math.abs(lz) < b[3] + 0.3;
    });

  // ---- sites: [x, z, yaw, type] in a grid
  const TYPES = ['wall', 'yard', 'shoulder', 'under', 'tree', 'bank', 'water', 'ridge'];
  const sites = new Map();
  let nSites = 0;
  function addSite(x, z, yaw, type, y = ground + 0.01) {
    if (inGarden(x, z, 0.1)) return;
    if (type === 'water' && (data.pondIslands || []).some(([ix, iz, r, hz]) => hz === undefined ? Math.hypot(x - ix, z - iz) < r + 1 : Math.abs(x - ix) < r + 1 && Math.abs(z - iz) < hz)) return;
    if (type !== 'water' && type !== 'ridge' && type !== 'bank' && covered(x, z)) return;
    if (type === 'tree' && underRoof(x, z, 5)) return;  // a crown needs ~2.5 m clear of any eave
    const k = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
    if (!sites.has(k)) sites.set(k, []);
    sites.get(k).push(x, z, yaw, TYPES.indexOf(type), y);
    nSites++;
  }
  // by the walls: every face of the boxes that stand on the ground (courtyard walls, house walls, gatehouses)
  for (const b of data.nav.boxes) {
    const [cx, cz, hx, hz, a, low = -100, high = 100] = b;
    if (low > ground + 0.6 || high < ground + 1.4 || Math.max(hx, hz) < 0.6 || Math.max(hx, hz) > 25) continue;
    const c = Math.cos(a), s = Math.sin(a);
    const X = [c, -s], Z = [s, c];  // the box's local axes in world space (inverse of the walk controller's transform)
    // four faces: along local x at z = ±hz, along local z at x = ±hx
    for (const [along, normal, half, depth] of [[X, Z, hx, hz], [Z, X, hz, hx]]) {
      if (half < 0.6) continue;
      for (let t = -half + 0.4; t < half - 0.3; t += 0.9) for (const side of [-1, 1]) {
        const off = depth + 0.28;
        const x = cx + along[0] * t + normal[0] * off * side, z = cz + along[1] * t + normal[1] * off * side;
        if (solid(x, z, 0.12) || crops.onRoad(x, z, 0.3) || wet(x, z)) continue;
        const yaw = Math.atan2(normal[0] * side, normal[1] * side);  // plant +Z away from the wall
        const inHome = x > HOME[0] && x < HOME[2] && z > HOME[1] && z < HOME[3];
        addSite(x, z, yaw, inHome ? 'yard' : 'wall');
        // now and then a flowering tree a little way out from a wall among the houses
        if (!inHome && hash(Math.round(x * 3), Math.round(z * 3), 9) < 0.01) {
          const tx = x + normal[0] * side * 1.8, tz = z + normal[1] * side * 1.8;
          if (!solid(tx, tz, 2.5) && !crops.onRoad(tx, tz, 1.0) && !wet(tx, tz)) addSite(tx, tz, 0, 'tree');
        }
      }
    }
  }
  // road shoulders and the strip under the poplar rows
  for (const R of Object.values(data.roads)) {
    for (let i = 0; i + 1 < R.pts.length; i++) {
      const [ax, az] = R.pts[i], [bx, bz] = R.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.1) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let t = 0; t < L; t += 0.8) for (const side of [-1, 1]) {
        const h = hash(Math.round(ax + t * 7), Math.round(az + side * 13), i);
        const under = R.width >= 5 && h < 0.45;
        const off = R.width / 2 + (under ? 1.8 + h * 2.6 : 0.35 + h * 1.6);
        const x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        if (solid(x, z, 0.1) || wet(x, z) || crops.onRoad(x, z, 0.2)) continue;
        addSite(x, z, 0, under ? 'under' : 'shoulder');
      }
    }
  }

  // pond banks (reeds, cattails, washing stones on the slope down to the water) and the open water (lotus)
  for (const [name, P] of Object.entries(data.pondShapes || {})) {
    const o = P.outline, water = P.water ?? -0.7;
    let area = 0;
    for (let i = 0; i < o.length; i++) { const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length]; area += ax * bz - bx * az; }
    const out = area > 0 ? 1 : -1;  // which side of the edge is outside
    const lotus = name !== 'north pond';
    for (let i = 0; i < o.length; i++) {
      const [ax, az] = o[i], [bx, bz] = o[(i + 1) % o.length];
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      const nx = dz * out, nz = -dx * out;  // outward normal
      for (let t = 0.3; t < L; t += 0.9) {
        const h = hash(Math.round(ax + t * 5), Math.round(az + t * 3), 21);
        const off = 0.1 + h * 1.5;
        const x = ax + dx * t + nx * off, z = az + dz * t + nz * off;
        if (crops.onRoad(x, z, 0.4)) continue;  // (the pond's own water boxes would reject every bank site)
        addSite(x, z, Math.atan2(nx, nz), 'bank', water + Math.min(1, off / 4) * (ground - water) - 0.03);
        if (lotus && t % 1.8 < 0.9) {
          const w = 1.5 + hash(Math.round(ax + t), Math.round(az - t), 22) * 6;
          const lx = ax + dx * t - nx * w, lz = az + dz * t - nz * w;
          if (inside([lx, lz], o)) addSite(lx, lz, 0, 'water', water + 0.02);
        }
      }
    }
  }
  // reeds along the village ditches and the south canal, on the bank slopes of each kit channel module
  for (const [key, len, hw, lo, hi, y0, y1] of [['ditch wet', 5, 0.62, 0.0, 0.7, -0.48, -0.2], ['river', 10, 3.7, 0.4, 1.4, -0.9, -0.2]]) {
    for (const [x, iy, z, rot] of data.instances[key] || []) {
      if (Math.hypot(x + 40, z - 110) > 800) continue;
      const dx = -Math.sin(rot), dz = -Math.cos(rot), nx = dz, nz = -dx;
      for (let t = 0.4; t < len; t += 1.0) for (const side of [-1, 1]) {
        const h = hash(Math.round((x + dx * t) * 3), Math.round((z + dz * t) * 3), side + 31);
        const off = hw + lo + h * (hi - lo);
        const px = x + dx * t + nx * off * side, pz = z + dz * t + nz * off * side;
        if (crops.onRoad(px, pz, 0.3)) continue;
        addSite(px, pz, 0, 'bank', iy + y0 + h * (y1 - y0));
      }
    }
  }
  // field ridges along the west and south edge of each parcel near the village (3 m segments), and at their ends
  // now and then a straw stack or a scarecrow
  for (const f of data.fields) {
    const [x0, z0, x1, z1] = f;
    if (Math.hypot((x0 + x1) / 2 + 40, (z0 + z1) / 2 - 110) > 750) continue;
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z0, x0, z1]]) {
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      const yaw = Math.atan2(-dz, dx);
      for (let t = 1.5; t < L - 1; t += 3) {
        const x = ax + dx * t, z = az + dz * t;
        if ([-1.6, 0, 1.6].some((u) => crops.onRoad(x + dx * u, z + dz * u, 2.6)) || wet(x, z)) continue;
        addSite(x, z, yaw, 'ridge');
      }
    }
  }

  // ---- geometry per species and state, one InstancedMesh each
  const mat = makeToon({kind: 'color', sway: true});
  mat.vertexColors = true;
  const root = new THREE.Group();
  root.name = 'flowers near the player';
  scene.add(root);
  const geoms = new Map(), pools = new Map();
  function geomFor(sp, state) {
    const key = `${sp.id}|${state}`;
    if (!geoms.has(key)) {
      const b = new Builder(1 + [...sp.id].reduce((a, c) => a + c.charCodeAt(0), 0) * 97);
      sp.make(b, sp.tree ? state : state === 'bloom');
      geoms.set(key, b.pos.length ? b.geometry() : null);
    }
    return geoms.get(key);
  }
  function pool(key, g, need) {
    let m = pools.get(key);
    if (m && m.instanceMatrix.count >= need) return m;
    if (m) { root.remove(m); m.dispose(); }
    m = new THREE.InstancedMesh(g, mat, Math.ceil(need * 1.4) + 32);
    m.name = key;
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.castShadow = key.startsWith('straw stack') || key.startsWith('reed') || key.startsWith('paulownia') || key.startsWith('peach') || key.startsWith('pear') || key.startsWith('sunflower') || key.startsWith('hollyhock');
    pools.set(key, m);
    root.add(m);
    return m;
  }
  function stateOf(sp, month) {
    if (!inMonths(month, sp.present)) return null;
    if (inMonths(month, sp.bloom)) return 'bloom';
    if (sp.tree) return inMonths(month, sp.leaf) ? 'leaf' : 'bare';
    return 'leaf';
  }

  let at = null, month = -1, radius = 55;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function regenerate(cx, cz) {
    const buckets = new Map();
    // which species can grow at each kind of site this month, with their weights
    const choice = TYPES.map((t) => SPECIES.map((sp) => [sp, stateOf(sp, month), sp.at[t] || 0]).filter(([, st, w]) => st && w > 0));
    const totals = choice.map((list, t) => (list.length ? list.reduce((a, [, , w]) => a + w, 0) + (EMPTY[TYPES[t]] || 0) : 0));
    const r = radius;
    for (let gx = Math.floor((cx - r) / CELL); gx <= Math.floor((cx + r) / CELL); gx++)
      for (let gz = Math.floor((cz - r) / CELL); gz <= Math.floor((cz + r) / CELL); gz++) {
        const list = sites.get(gx * 100003 + gz);
        if (!list) continue;
        for (let i = 0; i < list.length; i += 5) {
          const x = list[i], z = list[i + 1], ti = list[i + 3];
          if (Math.hypot(x - cx, z - cz) > (TYPES[ti] === 'tree' ? r * 2 : TYPES[ti] === 'ridge' ? r * 1.6 : r)) continue;
          // plants grow in patches: some stretches of wall are lush, others bare
          const patch = hash(Math.floor(x / 5), Math.floor(z / 5), 11);
          const h = hash(Math.round(x * 10), Math.round(z * 10), 3);
          if (h > DENSITY[TYPES[ti]] * (['tree', 'ridge', 'water'].includes(TYPES[ti]) ? 1 : 0.25 + 1.3 * patch) || !totals[ti]) continue;
          // pick the species from the site's own hash, so it stays the same plant all year
          let w = hash(Math.round(x * 10), Math.round(z * 10), 7) * totals[ti];
          let pick = null;
          for (const c of choice[ti]) { w -= c[2]; if (w <= 0) { pick = c; break; } }
          if (!pick) continue;
          const [sp, st] = pick;
          const key = `${sp.id}|${st}`;
          if (!buckets.has(key)) buckets.set(key, [sp, st, []]);
          const yaw = sp.facing ? list[i + 2] : hash(Math.round(x * 10), Math.round(z * 10), 5) * 6.283;
          const sc = TYPES[ti] === 'ridge' && !sp.id.startsWith('ridge') ? 1 : (sp.scale ?? 1) * (0.8 + hash(Math.round(x * 10), Math.round(z * 10), 6) * 0.45);
          buckets.get(key)[2].push(x, z, yaw, sc, list[i + 4]);
        }
      }
    for (const m of pools.values()) { m.count = 0; m.visible = false; }
    for (const [key, [sp, st, arr]] of buckets) {
      const g = geomFor(sp, st);
      if (!g) continue;
      const m = pool(key, g, arr.length / 5);
      let k = 0;
      for (let n = 0; n < arr.length; n += 5) {
        p.set(arr[n], arr[n + 4], arr[n + 1]);
        q.setFromAxisAngle(up, arr[n + 2]);
        s.setScalar(arr[n + 3]);
        m.setMatrixAt(k++, m4.compose(p, q, s));
      }
      m.count = k;
      m.visible = k > 0;
      m.instanceMatrix.needsUpdate = true;
    }
    at = {x: cx, z: cz};
  }

  return {
    root, sites: () => nSites, SPECIES,
    setRadius(r) { radius = r; at = null; },
    count: () => [...pools.values()].reduce((a, m) => a + (m.visible ? m.count : 0), 0),
    update(camera, m) {
      const moved = !at || Math.hypot(camera.position.x - at.x, camera.position.z - at.z) > 8;
      if (m !== month) { month = m; at = null; }
      if (!at || moved) regenerate(camera.position.x, camera.position.z);
    },
  };
}
