// 梦里的海 · Dream coast: the coast beyond the village's horizon, a separate page (never seen from the village).
// A green headland with a long beach and turquoise shallows, the surf breaking on the sand and round a rock, and
// the child and the dog walking it. The ocean, sky, terrain and post-processing are Ultra Water's (./ocean, MIT);
// this file wires them up for walking: a third-person camera, the two of them on the sand, a glass bar with the
// way home and the time of day, and the sound of the surf.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {OceanSim, defaultOceanParams} from './ocean/water/OceanSim.js';
import {OceanSurface} from './ocean/water/OceanSurface.js';
import {bakeShoreMap} from './ocean/water/shoreMap.js';
import {bakeWaterTextures} from './ocean/water/bakeTextures.js';
import {SkySystem} from './ocean/scene/sky.js';
import {createTerrain, heroRock} from './ocean/scene/terrain.js';
import {islandHeight} from './ocean/scene/islandHeight.js';
import {PlanarReflection} from './ocean/engine/PlanarReflection.js';
import {PostFX} from './ocean/engine/PostFX.js';
import {FullscreenQuad, rawPass} from './ocean/engine/fullscreen.js';
import {WaterQuery} from './ocean/water/WaterQuery.js';
import {UnderwaterPass} from './ocean/water/UnderwaterPass.js';
import {Spray} from './ocean/water/Spray.js';
import {MarineSnow} from './ocean/water/MarineSnow.js';
import {Floaters} from './ocean/scene/floaters.js';
import {FloaterShadow} from './ocean/scene/floaterShadow.js';
import {WaveCaustics} from './ocean/water/Caustics.js';
import {makeRig, bakeRig, POSE} from '../v2/creatures.js';
import {paletteTexture, MODELS_V} from '../v2/village.js';
import {createBeach} from './beach.js';
import {createSeaLife} from './sealife.js';
import {loadBaoDan, wearBaoDan} from '../v2/baodan.js';
import './coast.css';

const REFLECT_LAYER = 1;
const noTimer = {begin() {}, beginFrame() {}, endFrame() {}};

const renderer = new THREE.WebGLRenderer({antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance'});
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.capabilities.maxTextures = renderer.getContext().getParameter(WebGL2RenderingContext.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
document.body.prepend(renderer.domElement);

const mobile = matchMedia('(pointer: coarse)').matches;
const quality = mobile ? {resolution: 0.6, msaa: 2, reflections: true, reflectionScale: 0.35} : {resolution: 1, msaa: 4, reflections: true, reflectionScale: 0.5};
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80000);

// ---------------------------------------------------------------- the world (as in Ultra Water's demo)
const sky = new SkySystem(renderer);
const shore = bakeShoreMap(islandHeight, 1800, 512, (x, z) => {
  const q = ((x - heroRock.x) ** 2 + (z - heroRock.z) ** 2) / (8.5 * 8.5);
  return q < 1 ? 4 * (1 - q) : -Infinity;
});
const tex = bakeWaterTextures(renderer);
const ocean = new OceanSim(renderer, defaultOceanParams());
const caustics = new WaveCaustics(renderer, ocean);
const floatShadow = new FloaterShadow();
const surface = new OceanSurface(ocean, shore, sky, floatShadow.uniforms);
surface.uniforms.uFoamTex.value = tex.foam;
const su = surface.uniforms;
// tropical water: clear turquoise over the sand
su.uAbsorption.value.set(0.36, 0.045, 0.06);
su.uScatterColor.value.setRGB(0.0, 0.085, 0.085);
su.uFoamTint.value.set(0.66, 0.86, 0.84);

const scene = new THREE.Scene();
scene.environment = sky.cube;
scene.add(sky.background);
const terrain = createTerrain({sky, caustics: caustics.uniforms, floatShadow: floatShadow.uniforms, water: su,
  absorption: su.uAbsorption.value, reflectionLayer: REFLECT_LAYER});
scene.add(terrain.group);
su.uRock.value.set(heroRock.x, heroRock.z, 8.5, 0);

const sunLight = new THREE.DirectionalLight(0xffffff, Math.PI);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096);
Object.assign(sunLight.shadow.camera, {left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 5000});
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.6;
scene.add(sunLight, sunLight.target);
su.uShadowMatrix.value = terrain.uniforms.uSunShadowMatrix.value = sunLight.shadow.matrix;
su.uShadowBias.value = 0.05 / (sunLight.shadow.camera.far - sunLight.shadow.camera.near);

const query = new WaterQuery(renderer, surface, 512);
const floaters = new Floaters({scene, heightAt: islandHeight, patchMaterial: terrain.patchProp});
const underwater = new UnderwaterPass(surface, camera, caustics.uniforms);
underwater.params.scattering = 0.02;
let camWater = 0;
const reflection = new PlanarReflection(REFLECT_LAYER);
su.uReflMatrix.value = reflection.textureMatrix;
const emptyReflection = new THREE.DataTexture(new Uint8Array(4), 1, 1);
emptyReflection.needsUpdate = true;
const waterScene = new THREE.Scene();
const restore = new FullscreenQuad(rawPass(/* glsl */`
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
out vec4 outColor;
void main() { outColor = texture(uTex, vUv); }`, {uTex: {value: null}}));
restore.mesh.renderOrder = -1;
if (/OculusBrowser/.test(navigator.userAgent)) waterScene.add(restore.mesh);
const spray = new Spray(surface, shore, [...terrain.shoreRocks, {x: heroRock.x, z: heroRock.z, r: 8.5}]);
const snow = new MarineSnow(surface);
waterScene.add(surface.mesh, spray.mesh, spray.splash, spray.rockSplash, snow.mesh);
const post = new PostFX(renderer);
post.params.bloomStrength = mobile ? 0 : 0.05;
post.params.bloomThreshold = 1.5;

let hdrRT = null;
function makeTargets() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  hdrRT?.dispose();
  hdrRT = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: quality.msaa, generateMipmaps: false,
    depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.FloatType)});
  restore.material.uniforms.uTex.value = hdrRT.texture;
  su.uSceneColor.value = hdrRT.texture;
  su.uSceneDepth.value = hdrRT.depthTexture;
  su.uResolution.value.copy(size);
  reflection.scale = quality.reflectionScale;
  reflection.setSize(size.x, size.y);
  post.setSize(size.x, size.y);
  underwater.setSize(size.x, size.y);
}
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * quality.resolution);
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  makeTargets();
}
addEventListener('resize', resize);

let sunDirty = true;
function applySun() {
  sky.update();
  sunLight.position.copy(sky.sunDir).multiplyScalar(2000);
  sunLight.color.setRGB(sky.sunColor.x, sky.sunColor.y, sky.sunColor.z).multiplyScalar(1 / Math.max(sky.sunColor.x, 1e-4));
  sunLight.intensity = Math.PI * Math.max(sky.sunColor.x, 1e-4);
  renderer.shadowMap.needsUpdate = true;
  sunDirty = false;
}
const SUNS = {dawn: [6, 110], day: [42, 205], gold: [4, 250]};
function setSun(name) {
  const [elevation, azimuth] = SUNS[name];
  Object.assign(sky.params, {elevation, azimuth});
  sunDirty = true;
  for (const b of document.querySelectorAll('.coast-time button')) b.setAttribute('aria-pressed', String(b.dataset.sun === name));
}
for (const b of document.querySelectorAll('.coast-time button')) b.addEventListener('click', () => setSun(b.dataset.sun));

// ---------------------------------------------------------------- where you can walk: the sand and the grass
const H = (x, z) => islandHeight(x, z);
const walkable = (x, z, from) => {
  const h = H(x, z);
  if (h < -0.35) return false;                                       // wading only ankle-deep
  if (from !== undefined && h - from > 0.5) return false;             // too steep a step up a rock face
  return true;
};
// the child can also swim: out into the lagoon and beyond, as far as the open sea round the island
const swimmable = (x, z) => H(x, z) < -0.35 && Math.hypot(x, z) < 1400;
const SURFACE = -0.32;  // the swimmer's middle when floating, head out of the water
// the start: on the beach of the wide shelf, a few metres up from the water, facing the sea
function findBeach(bearing) {
  let r = 100;
  while (r < 900 && H(Math.cos(bearing) * r, Math.sin(bearing) * r) > 0) r += 1;
  let back = r;
  while (back > 50 && H(Math.cos(bearing) * back, Math.sin(bearing) * back) < 1.2) back -= 1;
  return {x: Math.cos(bearing) * back, z: Math.sin(bearing) * back, out: bearing};
}
// the wide, flat shelf of the island's south-west (Ultra Water's "Lagoon"): sand bars and soft swash
Object.assign(sky.params, {elevation: 42, azimuth: 205});
sky.update();
const start = findBeach(Math.atan2(sky.sunDir.z, sky.sunDir.x) - 1.48);

// ---------------------------------------------------------------- the child and the dog
const kid = {x: start.x, z: start.z, y: H(start.x, start.z), yaw: Math.atan2(-Math.cos(start.out), -Math.sin(start.out)), speed: 0, phase: 0, swim: false, depth: 0, vy: 0};
const dog = {x: start.x + 1.2, z: start.z + 0.8, y: 0, yaw: kid.yaw, speed: 0, phase: 0};
let child = null, dogRig = null, avatar = null;
const blob = (r) => {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false}));
  scene.add(m);
  return m;
};
const kidShadow = blob(0.32), dogShadow = blob(0.26);

// ---------------------------------------------------------------- palms and loungers; the sun sets over the sea in front of them
const beach = createBeach({scene, H, start, layer: REFLECT_LAYER});
const sea = createSeaLife({scene, H, start});
// bubbles from the swimmer
const bubbleMat = new THREE.MeshStandardMaterial({color: 0xe8f8ff, roughness: 0.1, transparent: true, opacity: 0.6});
const bubbles = Array.from({length: 28}, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bubbleMat); m.visible = false; scene.add(m); return {m, t: 0}; });
let bubbleT = 0, nextBubble = 0;
function goDeep() {
  document.body.classList.add('coast-diving');
  setTimeout(() => { location.href = '/dive.html'; }, 900);
}
{
  const b = start.out + 0.12;  // a little to one side of straight ahead
  SUNS.gold = [3.5, (THREE.MathUtils.radToDeg(Math.atan2(Math.cos(b), Math.sin(b))) + 360) % 360];
}
const prompt = document.createElement('p');
prompt.className = 'coast-prompt';
prompt.hidden = true;
document.body.append(prompt);
const restLine = document.createElement('p');
restLine.className = 'coast-rest';
restLine.hidden = true;
restLine.innerHTML = '<b>看海上的日落</b><small>The sun going down over the sea · 起身 get up: E / Esc</small>';
document.body.append(restLine);
let rest = null;  // {chair, t, from: [elevation, azimuth], to: [elevation, azimuth]}
function lieDown(chair) {
  rest = {chair, t: 0, from: [sky.params.elevation, sky.params.azimuth], to: SUNS.gold};
  document.body.dataset.rest = '1';
  restLine.hidden = false;
  prompt.hidden = true;
  for (const b of document.querySelectorAll('.coast-time button')) b.setAttribute('aria-pressed', String(b.dataset.sun === 'gold'));
  // the dog flops down on the sand beside the lounger
  const side = new THREE.Vector3(Math.cos(chair.yaw), 0, -Math.sin(chair.yaw));
  dog.x = chair.pos.x + side.x * 0.9; dog.z = chair.pos.z + side.z * 0.9;
}
function getUp() {
  if (!rest) return;
  const c = rest.chair;
  rest = null;
  delete document.body.dataset.rest;
  restLine.hidden = true;
  const side = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
  kid.x = c.pos.x - side.x * 0.8; kid.z = c.pos.z - side.z * 0.8;
}
addEventListener('keydown', (e) => {
  if (kid.swim) {
    if (e.code === 'KeyE' && kid.depth < 0.2 && Math.hypot(kid.x - sea.buoy.x, kid.z - sea.buoy.z) < 3.5) goDeep();
    return;  // in the water E and Q are up and down
  }
  if (e.code === 'KeyE' || (e.code === 'Escape' && rest)) {
    if (rest) getUp();
    else { const c = beach.nearest(kid.x, kid.z); if (c) lieDown(c); }
  }
});
prompt.addEventListener('click', () => {
  if (kid.swim) { if (Math.hypot(kid.x - sea.buoy.x, kid.z - sea.buoy.z) < 3.5) goDeep(); return; }
  const c = beach.nearest(kid.x, kid.z); if (c) lieDown(c);
});
restLine.addEventListener('click', getUp);
let sunStep = 0;
function restUpdate(dt) {
  if (!rest) {
    if (kid.swim) {
      const buoy = Math.hypot(kid.x - sea.buoy.x, kid.z - sea.buoy.z) < 3.5 && kid.depth < 0.2;
      prompt.hidden = false;
      prompt.textContent = buoy ? '🌊 深潜 Deep dive into the abyssal garden · E' : kid.depth > 0.3 ? '🫧 潜水中 Diving · E 浮上来 up · Q 再深一点 deeper' : '🏊 游泳 Swimming · Q 潜下去 dive · E 浮上来 up';
      prompt.classList.toggle('coast-prompt-go', buoy);
      return;
    }
    prompt.classList.remove('coast-prompt-go');
    prompt.hidden = !beach.nearest(kid.x, kid.z);
    if (!prompt.hidden) prompt.textContent = '🌅 躺下看日落 Lie down and watch the sunset · E';
    return;
  }
  rest.t += dt;
  // the sun goes down slowly (the sky is rebuilt a few times a second, not every frame)
  if ((sunStep -= dt) <= 0) {
    sunStep = 0.2;
    const k = THREE.MathUtils.smoothstep(rest.t, 0, 9);
    const [e0, a0] = rest.from, [e1, a1] = rest.to;
    const da = ((a1 - a0 + 540) % 360) - 180;
    Object.assign(sky.params, {elevation: THREE.MathUtils.lerp(e0, e1, k), azimuth: (a0 + da * k + 360) % 360});
    if (k < 1 || rest.t < 9.3) sunDirty = true;
  }
}
(async () => {
  try {
    const data = await (await fetch('/models/v2/village.json?v=' + MODELS_V)).json();
    const mat = new THREE.MeshStandardMaterial({map: paletteTexture(data.palette, 'summer'), roughness: 0.85});
    const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
    const gltf = await loader.loadAsync('/models/v2/creatures.glb?v=' + MODELS_V);
    const templates = {};
    gltf.scene.traverse((o) => {
      const n = o.userData.name || o.name;
      if (n.startsWith('RIG ')) templates[n.slice(4)] = o;
      if (o.isMesh) { o.material = mat; o.castShadow = true; }
    });
    child = bakeRig(makeRig(templates.child));
    dogRig = bakeRig(makeRig(templates.dog));
    scene.add(child.root, dogRig.root);
    // BaoDan, worn over the child's rig (which is still what the walking, swimming and resting pose)
    try { avatar = wearBaoDan(child, await loadBaoDan(MODELS_V)); } catch (e) { console.warn('BaoDan could not be loaded', e); }
  } catch (e) { console.warn('the child and the dog could not be loaded', e); }
})();

// ---------------------------------------------------------------- input: keys, drag to look, wheel to zoom, a pad on phones
const keys = new Set(), touches = new Set();
addEventListener('keydown', (e) => { if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ControlLeft', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { keys.add(e.code); if (e.code !== 'KeyE') e.preventDefault(); } });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat && !rest && !kid.swim) avatar?.jump(); });
addEventListener('blur', () => keys.clear());
const view = {yaw: kid.yaw, pitch: 0.18, dist: 4.2};
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, id: e.pointerId}; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  view.yaw -= (e.clientX - drag.x) * 0.005;
  view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag.y) * 0.004, -0.15, 1.2);
  drag.x = e.clientX; drag.y = e.clientY;
});
for (const ev of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(ev, () => { drag = null; });
renderer.domElement.addEventListener('wheel', (e) => { view.dist = THREE.MathUtils.clamp(view.dist * (1 + Math.sign(e.deltaY) * 0.1), 2.2, 40); }, {passive: true});
const pad = document.querySelector('.coast-pad');
if (mobile) {
  pad.hidden = false;
  for (const b of pad.querySelectorAll('button')) {
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); touches.add(b.dataset.dir); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => touches.delete(b.dataset.dir));
  }
}

function walk(dt) {
  if (rest) {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => keys.has(k)) || touches.size) getUp();
    else { kid.speed = 0; dog.speed = 0; return; }
  }
  const fwd = Number(keys.has('KeyW') || keys.has('ArrowUp') || touches.has('forward')) - Number(keys.has('KeyS') || keys.has('ArrowDown') || touches.has('back'));
  const side = Number(keys.has('KeyD') || keys.has('ArrowRight') || touches.has('right')) - Number(keys.has('KeyA') || keys.has('ArrowLeft') || touches.has('left'));
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  let speed = 0;
  const ok = (x, z) => walkable(x, z, kid.swim ? undefined : kid.y) || swimmable(x, z);
  if (fwd || side) {
    // move relative to the camera; the child turns to face the way he goes
    const a = view.yaw + Math.atan2(-side, fwd);
    const v = kid.swim ? (run ? 2.6 : 1.4) : run ? 4.2 : 1.9;
    const nx = kid.x - Math.sin(a) * v * dt, nz = kid.z - Math.cos(a) * v * dt;
    if (ok(nx, nz)) { kid.x = nx; kid.z = nz; speed = v; }
    else if (ok(nx, kid.z)) { kid.x = nx; speed = v * 0.6; }
    else if (ok(kid.x, nz)) { kid.z = nz; speed = v * 0.6; }
    kid.yaw = THREE.MathUtils.lerp(kid.yaw, kid.yaw + Math.atan2(Math.sin(a - kid.yaw), Math.cos(a - kid.yaw)), 1 - Math.exp(-10 * dt));
  }
  kid.speed = THREE.MathUtils.damp(kid.speed, speed, 10, dt);
  kid.phase += kid.speed * dt * (kid.swim ? 1.6 : 3.1);
  const floor = H(kid.x, kid.z);
  const wasSwimming = kid.swim;
  kid.swim = floor < -0.75;
  if (kid.swim) {
    // up and down in the water: Q (or Ctrl) dives, E (or Space) comes up; he floats back up slowly on his own
    const down = keys.has('KeyQ') || keys.has('ControlLeft') || touches.has('down');
    const upk = keys.has('KeyE') || keys.has('Space') || touches.has('up');
    const want = down ? 1.6 : upk ? -1.8 : -0.25;
    kid.vy = THREE.MathUtils.damp(kid.vy, want, 4, dt);
    kid.depth = THREE.MathUtils.clamp(kid.depth + kid.vy * dt, 0, Math.max(0, SURFACE - (floor + 0.45)));
    kid.y = SURFACE - kid.depth;
    if (!wasSwimming) { kid.depth = 0; kid.vy = 0; }
  } else {
    kid.depth = 0;
    kid.y = Math.max(floor, -0.35);
  }
  // the dog runs after, sometimes darting down to the water's edge
  // (into the sea he waits at the water's edge, watching)
  const dx = kid.x - dog.x, dz = kid.z - dog.z, d = Math.hypot(dx, dz);
  const want = d > 2.2 ? Math.min(6, (d - 1.6) * 2.5) : 0;
  if (want > 0) {
    const nx = dog.x + dx / d * want * dt, nz = dog.z + dz / d * want * dt;
    if (walkable(nx, nz)) { dog.x = nx; dog.z = nz; }
    dog.yaw = Math.atan2(-dx, -dz);
  }
  dog.speed = THREE.MathUtils.damp(dog.speed, want, 8, dt);
  dog.phase += dog.speed * dt * 4;
  dog.y = Math.max(H(dog.x, dog.z), -0.3);
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
function poseThem(t) {
  if (child && rest) {
    // lying back on the lounger, legs out towards the sea, hands behind the head
    const c = rest.chair, hip = child.rest.hips?.p.y ?? 0.6;
    POSE.biped(child, t, 0, 0);
    child.root.rotation.set(1.0, c.yaw, 0, 'YXZ');
    _q.setFromEuler(_e.set(1.0, c.yaw, 0, 'YXZ'));
    _v.set(0, hip, 0).applyQuaternion(_q);
    child.root.position.copy(c.seat).sub(_v);
    const P = child.parts;
    P['leg L'].rotation.x = P['leg R'].rotation.x = 1.0;
    P['knee R'].rotation.x = -0.5;
    P['arm L'].rotation.x = P['arm R'].rotation.x = 2.7;
    P['arm L'].rotation.z = -0.45; P['arm R'].rotation.z = 0.45;
    if (P['forearm L']) P['forearm L'].rotation.x = P['forearm R'].rotation.x = 1.7;
    P.torso.scale.y = 1 + Math.sin(t * 1.2) * 0.012;
    kid.x = c.pos.x; kid.z = c.pos.z; kid.y = c.pos.y;
  } else if (child && kid.swim) {
    // swimming: lying along the water, arms pulling in turn, legs kicking; nose down when diving
    const hip = child.rest.hips?.p.y ?? 0.6, tilt = -1.35 - Math.min(0.5, kid.depth * 0.25) * (kid.vy > 0.2 ? 1 : 0);
    POSE.biped(child, t, 0, 0);
    _q.setFromEuler(_e.set(tilt, kid.yaw, 0, 'YXZ'));
    child.root.quaternion.copy(_q);
    _v.set(0, hip, 0).applyQuaternion(_q);
    child.root.position.set(kid.x, kid.y + Math.sin(t * 1.4) * 0.03, kid.z).sub(_v);
    const P = child.parts, s = kid.speed > 0.2 ? 1 : 0.35, ph = kid.phase * 2.2 + t * (kid.speed > 0.2 ? 0 : 1.6);
    P['arm L'].rotation.x = 1.6 + Math.sin(ph) * 1.5 * s; P['arm R'].rotation.x = 1.6 - Math.sin(ph) * 1.5 * s;
    P['leg L'].rotation.x = Math.sin(ph * 2) * 0.35 * s; P['leg R'].rotation.x = -Math.sin(ph * 2) * 0.35 * s;
    P.head.rotation.x = kid.depth > 0.3 ? 0.2 : -0.6;  // looking ahead above the water, down at the reef below it
  } else if (child) {
    child.root.position.set(kid.x, kid.y, kid.z);
    child.root.rotation.set(0, kid.yaw, 0);
    POSE.biped(child, t, kid.speed, kid.phase);
  }
  kidShadow.visible = !kid.swim;
  // bubbles rising from a diver
  if (kid.swim && kid.depth > 0.3 && (bubbleT -= 1 / 60) <= 0) {
    bubbleT = 0.12 + Math.random() * 0.25;
    const b = bubbles[nextBubble++ % bubbles.length];
    b.m.position.set(kid.x + (Math.random() - 0.5) * 0.2, kid.y + 0.3, kid.z + (Math.random() - 0.5) * 0.2);
    b.m.visible = true; b.t = 0;
  }
  for (const b of bubbles) {
    if (!b.m.visible) continue;
    b.t += 1 / 60;
    b.m.position.y += 0.02; b.m.position.x += Math.sin(b.t * 9) * 0.004;
    b.m.scale.setScalar(1 + b.t * 0.6);
    if (b.m.position.y > -0.05) b.m.visible = false;
  }
  if (dogRig) {
    dogRig.root.position.set(dog.x, dog.y, dog.z);
    dogRig.root.rotation.y = dog.yaw;
    POSE.quad(dogRig, t, dog.speed, dog.phase, {sit: dog.speed < 0.2 ? 1 : 0, wag: 0.8});
  }
  kidShadow.position.set(kid.x, kid.y + 0.03, kid.z);
  dogShadow.position.set(dog.x, dog.y + 0.03, dog.z);
}

const look = new THREE.Vector3(), camPos = new THREE.Vector3();
function placeCamera(dt, snap = false) {
  if (rest) {
    // low, behind and beside the lounger, looking out past the child's feet to the sun on the sea
    const c = rest.chair, out = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), side = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    const want = c.seat.clone().addScaledVector(out, -2.9).addScaledVector(side, 0.9).setY(c.seat.y + 1.0);
    camPos.lerp(want, 1 - Math.exp(-2.5 * dt));
    // looking a little down: the child and the lounger in the lower third, the horizon and the sun above the middle
    look.lerp(c.seat.clone().addScaledVector(out, 40).setY(c.seat.y - 2.6), 1 - Math.exp(-2.5 * dt));
    camera.position.copy(camPos);
    camera.lookAt(look);
    return;
  }
  const under = kid.swim && kid.depth > 0.35;
  look.set(kid.x, kid.y + (kid.swim ? 0.2 : 1.1), kid.z);
  const c = Math.cos(view.pitch);
  const want = new THREE.Vector3(kid.x + Math.sin(view.yaw) * view.dist * c, look.y + Math.sin(view.pitch) * view.dist + 0.3, kid.z + Math.cos(view.yaw) * view.dist * c);
  if (under) want.y = THREE.MathUtils.clamp(want.y, H(want.x, want.z) + 0.5, -0.6);  // down with him, under the surface
  else want.y = Math.max(want.y, H(want.x, want.z) + 0.6, 0.6);  // stay out of the sand (and above the surf)
  if (snap) camPos.copy(want); else camPos.lerp(want, 1 - Math.exp(-8 * dt));
  camera.position.copy(camPos);
  camera.lookAt(look);
}

// ---------------------------------------------------------------- the sound of the surf (WebAudio, nothing downloaded)
let audio = null;
const soundBtn = document.querySelector('.coast-sound');
function startSurf() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const c = new AC(), n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = n; src.loop = true;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
  const g = c.createGain(); g.gain.value = 0;
  src.connect(lp).connect(g).connect(c.destination);
  src.start();
  audio = {c, g, lp};
}
soundBtn.addEventListener('click', () => {
  if (!audio) startSurf();
  else if (audio.c.state === 'running') audio.c.suspend(); else audio.c.resume();
  const on = audio && audio.c.state !== 'suspended';
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.textContent = on ? '🔊 海浪 Surf' : '🔈 海浪 Surf';
});
function surfSound(t) {
  if (!audio) return;
  // waves arrive every ~8 s: a swelling roar and a long hiss; louder the closer to the water's edge
  const near = THREE.MathUtils.clamp(1 - Math.max(0, kid.y) / 12, 0.15, 1);
  const w = Math.pow(0.5 + 0.5 * Math.sin(t * 0.78), 3);
  audio.g.gain.setTargetAtTime((0.05 + w * 0.18) * near, audio.c.currentTime, 0.3);
  const muffled = camera.position.y < camWater - 0.2;
  audio.lp.frequency.setTargetAtTime(muffled ? 220 : 400 + w * 1400, audio.c.currentTime, 0.4);
}

// ---------------------------------------------------------------- frame
let elapsed = 0;
let avatarMood = null;
function renderFrame(dt) {
  elapsed += dt;
  avatar?.sync({speed: kid.speed, mood: avatarMood, free: !rest && !kid.swim});
  if (sunDirty) applySun();
  if (query.resultCount > 0) camWater = query.result[0];
  floaters.ingest(query, 1);
  floaters.step(dt);
  floatShadow.update(renderer, floaters.scene, floaters.bodies, sky.sunDir);
  for (let i = 0; i < 8; i++) { su.uImpact.value[i].set(0, 0, 1e9, 0); su.uImpactSize.value[i] = 1; }
  ocean.update(dt, noTimer);
  caustics.update(sky.sunDir);
  surface.update(camera, elapsed % 3600);
  spray.update();
  query.submit(floaters.collectPoints([camera.position]), floaters.count, floaters.layout, elapsed);
  const camY = camera.position.y;
  const submerged = camY < camWater - 0.3, nearSurface = camY < camWater + 1.2;
  su.uCamSide.value = camY > camWater + 0.5 ? -1 : camY < camWater - 0.5 ? 1 : 0;
  snow.update(camera, hdrRT.height, nearSurface);
  if (quality.reflections && !submerged) { reflection.render(renderer, scene, camera); su.uReflection.value = reflection.target.texture; }
  else su.uReflection.value = emptyReflection;
  renderer.setRenderTarget(hdrRT);
  renderer.setClearColor(0x000000, 1);
  renderer.clear(true, true, false);
  renderer.render(scene, camera);
  su.uShadowMap.value = sunLight.shadow.map.depthTexture;
  hdrRT.resolveDepthBuffer = nearSurface;
  renderer.render(waterScene, camera);
  hdrRT.resolveDepthBuffer = true;
  let frame = hdrRT.texture;
  if (nearSurface) frame = underwater.render(renderer, hdrRT, camY < camWater - 0.8);
  post.render(frame, dt);
}

try { localStorage.setItem('sv2-coast-visited', '1'); } catch { /* private window */ }
resize();
setSun('day');
applySun();
placeCamera(0, true);
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  walk(dt);
  restUpdate(dt);
  beach.update(now / 1000);
  avatarMood = rest ? 'happy' : null;
  sea.update(dt, now / 1000, kid.swim ? new THREE.Vector3(kid.x, kid.y, kid.z) : null);
  poseThem(now / 1000);
  placeCamera(dt);
  surfSound(now / 1000);
  renderFrame(dt);
  document.getElementById('coast-loading')?.remove();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__coast = {camera, kid, dog, view, sky, setSun, renderer, beach, sea, keys, lieDown, getUp, get rest() { return rest; }, step: (dt = 1 / 30) => { walk(dt); restUpdate(dt); beach.update(performance.now() / 1000); sea.update(dt, performance.now() / 1000, kid.swim ? new THREE.Vector3(kid.x, kid.y, kid.z) : null); poseThem(performance.now() / 1000); placeCamera(dt); renderFrame(dt); }};
