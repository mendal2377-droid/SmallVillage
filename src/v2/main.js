// SmallVillage 2.0 page: choose a place on the painted map or the 3D map, glide down by paraglider and walk
// (shared walk controller + exported v2 navigation), with crops around the player, month/sky controls and
// quality tiers for phones. This is the front page (index.html); the original app lives on as classic.html.
import {installGate} from './gate.js';
import {createCourtyard} from './courtyard.js';
import {dressLane} from './lane.js';
import {createHome,supperAt} from './home.js';
import {createHearths} from './hearth.js';
import {createMemories} from './memories.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {loadVillage, createSky, MODELS_V} from './village.js';
import {createCrops} from './crops.js';
import {createFlora} from './flora.js';
import {createGrass} from './grass.js';
import {createWater} from './water.js';
import {createNature} from './nature.js';
import {createPost} from './post.js';
import {createBuild} from './build.js';
import {createGarden} from './garden.js';
import {createIsland} from './island.js';
import {createEntrance} from './entrance.js';
import {toonUniforms, makeToon} from './toon.js';
import {loadBaoDan, wearBaoDan} from './baodan.js';
import {createGuide} from './guide.js';
import {createWalkController} from '../walk.js';
import {createGlider} from './glide.js';
import {createLanding} from './landing.js';
import {loadCreatures, createLife, createFollowCamera} from './creatures.js';
import {createFishing} from './fishing.js';
import {createActivities} from './activities.js';
import {createClimate} from './climate.js';
import {prepareLamps, createNightLights} from './nightlights.js';
import {createWheatEvening} from './acts/wheat.js';
import {createEaves} from './acts/eaves.js';
import {createRooftop} from './acts/rooftop.js';
import {createFan} from './acts/fan.js';
import {createEvening} from './acts/evening.js';
import {createDrips} from './drips.js';
import {createAmbience} from './ambience.js';
import {sounds} from './sounds.js';
import {nearestPond} from './acts/common.js';
import {loadVillagers, createPeople} from './people.js';
import {createStory} from './story.js';
import {createPhoto} from './photo.js';
import {createTraffic, splitWheels, WHEELS} from './traffic.js';
import {makeRig, bakeRig, POSE} from './creatures.js';
import {createFestival} from './festival.js';
import './v2.css';

// ---------------------------------------------------------------- quality tiers
export const QUALITY = {
  high: {pixelRatio: 1.5, shadowMap: 4096, shadowExtent: 220, near: 70, lod1: 450, smallCull: 320, crops: [25, 60], flora: 55, grass: [38, 1], fog: 1.0, clouds: 1},
  low: {pixelRatio: 1.0, shadowMap: 1024, shadowExtent: 110, near: 35, lod1: 260, smallCull: 150, viewDist: 900, shadowLod: 1, crops: [12, 30], flora: 30, grass: [22, 0.7], fog: 1.9, clouds: 0.5},
};
function autoQuality() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  return coarse || small || weak ? 'low' : 'high';
}

const host = document.getElementById('v2-canvas');
// the control panel folds to its title (folded by default on small screens so the view stays clear)
const panel = document.querySelector('.v2-panel'), toggle = document.getElementById('v2-toggle');
function fold(on) { panel.classList.toggle('collapsed', on); toggle.setAttribute('aria-expanded', String(!on)); }
toggle.addEventListener('click', () => fold(!panel.classList.contains('collapsed')));
fold(true);  // developer controls start folded; the main page belongs to the maps
const status = document.getElementById('v2-status');
const params = new URLSearchParams(location.search);
const qualitySel = document.getElementById('v2-quality');
qualitySel.value = params.get('quality') || 'auto';
let autoLow = false;  // set when frames keep lagging on the 'auto' setting (see the loop)
const tierName = () => (qualitySel.value === 'auto' ? (autoLow ? 'low' : autoQuality()) : qualitySel.value);
let Q = QUALITY[tierName()];

// start-up timings (ms since the page started), for checking the load on slow phones: __sv2.boot
const BOOT = [];
const bootMark = (name) => BOOT.push([name, Math.round(performance.now())]);
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
// in the built site, do not stop to read back every shader's compile log (that wait cost seconds on first view)
renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
renderer.toneMapping = THREE.NoToneMapping;  // matches Blender's "Standard" view transform
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const post = createPost(renderer, scene);  // glow, warm grade, tilt-shift from the air (high quality)
const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 9000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;

function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h);
  post?.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- walking with collisions
const walkBtn = document.getElementById('v2-walk');
const pad = document.getElementById('v2-pad');
const player = new THREE.PerspectiveCamera(64, 1, 0.04, 9000);  // the child's eyes, driven by the walk controller
const walk = createWalkController(player, renderer.domElement, (on) => {
  controls.enabled = !on;
  if (on) life?.start(); else { showHud(); fishing?.stop(); acts?.stop(); life?.stop(); }
  personBtn.hidden = !on;
  walkBtn.textContent = on ? 'Orbit' : 'Walk';
  host.dataset.navigationMode = on ? 'walk' : 'orbit';
  pad.hidden = !(on && matchMedia('(pointer: coarse)').matches);
  if (!on) {
    camera.position.copy(player.position);
    camera.quaternion.copy(player.quaternion);
    camera.fov = 42;
    camera.near = 0.2;
    camera.updateProjectionMatrix();
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    controls.target.copy(camera.position).addScaledVector(d, 20);
  }
}, {smooth: true, stairAssist: true});
// on touch screens: a thumb stick at the bottom left (pushed all the way, he runs) and a jump button at the right
pad.innerHTML = '<div class="v2-stick" aria-label="Walk"><i></i></div><button type="button" class="v2-jump" aria-label="Jump">⤒<small>跳</small></button>';
{
  const stick = pad.querySelector('.v2-stick'), knob = stick.querySelector('i');
  let id = null;
  const move = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    walk.setStick(dx, -dy);
  };
  stick.addEventListener('pointerdown', (e) => { if(id !== null) return; id = e.pointerId; stick.setPointerCapture(id); move(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(ev, (e) => {
    if (e.pointerId !== id) return;
    id = null;
    knob.style.transform = '';
    walk.setStick(0, 0);
  });
  pad.querySelector('.v2-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); if (freeWalking()) avatar?.jump(); });
}

function freeSpotNear(x, z) {
  // spiral out until the walk controller finds standing room (not inside a building, tree or water)
  for (let r = 0; r < 40; r += 1.5) {
    for (let k = 0; k < Math.max(1, r * 4); k++) {
      const a = (k / Math.max(1, r * 4)) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const h = walk.standAt(px, pz, village.data.nav.ground);
      if (h !== undefined) return [px, h, pz];
    }
  }
  return [x, village.data.nav.ground, z];
}

function startWalking(x, z, yaw = 0) {
  if (!walk.nav) walk.enter({...village.data.nav});  // initialise boxes once, then place
  const [px, h, pz] = freeSpotNear(x, z);
  walk.enter({...village.data.nav, spawn: [px, h + walk.eyeHeight, pz], yaw});
  setFirstPerson(life?.firstPerson ?? false);  // restores the walking field of view after a glide and snaps the camera
}

// third person by default (the child and the dog in view); V or the button switches to the child's eyes
const personBtn = document.getElementById('v2-person');
let follow = null;
function setFirstPerson(on) {
  life?.setFirstPerson(on);
  personBtn.innerHTML = (on ? '👁 1st' : '🧒 3rd') + ' <kbd>V</kbd>';
  camera.fov = on ? 64 : 52;
  camera.near = on ? 0.04 : 0.1;
  camera.updateProjectionMatrix();
  if (walk.enabled) viewCamera(1 / 60, true);
}
function viewCamera(dt, snap = false) {
  if (!walk.enabled || !life) return;
  if (fishing?.active || acts?.ownsCamera) {  // the activity frames its own shots; the child is always in view
    life.child.root.visible = true;
    if (fishing.active) fishing.updateCamera(camera, dt); else acts.updateCamera(camera, dt);
    return;
  }
  if (life.firstPerson) {
    camera.position.copy(player.position);
    camera.quaternion.copy(player.quaternion);
  } else {
    follow.update(player, dt, snap);
    life.child.root.visible = !follow.tight;
  }
  // Frame the next treads without changing the player's chosen look angle.
  camera.rotateX(-.38 * walk.stairs * Math.max(0, 1 - Math.abs(walk.pitch) / .55));
}
personBtn.addEventListener('click', () => setFirstPerson(!life.firstPerson));
addEventListener('keydown', (e) => { if (e.code === 'KeyV' && walk.enabled && !fishing?.active && !acts?.ownsCamera) setFirstPerson(!life.firstPerson); });

// ---------------------------------------------------------------- load and UI
let village, sky, crops, flora, life, fishing, acts, climate, ambience, nightLights, people, story, photo;
const t0 = performance.now();
status.textContent = 'Opening the village…';
try {
  village = await loadVillage(scene, {onProgress: (w) => { status.textContent = `Loaded ${w}…`; }, prepare: prepareLamps});
bootMark('village');
} catch (err) {
  status.textContent = 'The village could not be loaded: ' + err.message;
  throw err;
}
// the concrete lane along the north side of the home row (the satellite trace left it as grass): kit lane
// modules, and a road entry so crops, flowers, the radar and the villagers' paths all know it
{
  const g = village.geometryByName('KIT road lane L0'), z = 93.5, x0 = -250, x1 = 10;
  if (g) {
    const n = Math.ceil((x1 - x0) / 5), lane = new THREE.InstancedMesh(g, village.kitMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
    for (let i = 0; i < n; i++) lane.setMatrixAt(i, m4.compose(new THREE.Vector3(x0 + i * 5, 0.003, z), q, new THREE.Vector3(1, 1, 1)));
    lane.receiveShadow = true;
    lane.name = 'lane home north';
    scene.add(lane);
    village.data.roads['lane home north'] = {width: 3, pts: [[x0, z], [x1, z]]};
  }
}
sky = createSky(scene, village.data);
bootMark('sky');
const build = createBuild({sun: sky.sun});  // the village rises round the old home the first time you come in
nightLights = createNightLights(scene, village);
crops = createCrops(scene, village);
bootMark('crops');
const garden = createGarden({scene, village});  // before the flora and grass: its fence is in the nav boxes
bootMark('garden');
const island = createIsland({scene, village});  // the bamboo island in the north pond (also before the flora)
bootMark('island');
const entrance = createEntrance({scene, village});  // 村口: the bus stop for the city
bootMark('entrance');
// the flowers, the grass and the festival are built after the first picture (see loadLater): a phone shows the map sooner
let grass = null, festival = null;
const nature = createNature({scene, village, crops, camera});
bootMark('nature');
// Decode independently. BaoDan has a fallback if his model is missing.
const [templates, boy, villagerTemplates] = await Promise.all([
  loadCreatures(village.kitMatDry).then(t => { bootMark('animals ready'); return t; }),
  loadBaoDan(MODELS_V).catch(error => { console.warn('Using the child rig', error); return null; }),
  loadVillagers(village.kitMatDry),
]);
bootMark('creatures');
follow = createFollowCamera(camera, walk);
life = createLife({scene, templates, walk, player, data: village.data, getMonth: () => Number(monthSel.value), sounds});
// BaoDan, the boy you play, worn over the child's part rig (which stays as the invisible puppet everything poses)
let avatar = null;
try {
  if (boy) avatar = wearBaoDan(life.child, boy, {material: (m) => makeToon({kind: 'color', map: m.map, weather: false})});
} catch (e) { console.warn('BaoDan could not be loaded; the old child stays', e); }
// free: just walking about (no activity, no fishing, no posture, the child upright): his own clips play
const freeWalking = () => walk.enabled && !glider.active && !acts?.active && !fishing?.active && !life.posture &&
  Math.abs(life.child.root.rotation.x) + Math.abs(life.child.root.rotation.z) < 1e-3;
const syncAvatar = () => avatar?.sync({speed: life.kid?.speed ?? 0, mood: life.mood ?? null, free: freeWalking(), gesture: life.gesture});
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat && !e.target.closest?.('input, textarea, select') && freeWalking()) avatar?.jump();
});
setFirstPerson(false);
let water = null;  // the stones by the water and the ripples: built after the first picture (loadLater)
fishing = createFishing({scene, camera, walk, player, life, village,
  getMonth: () => Number(monthSel.value), getSky: () => climate.skyName(), busy: () => Boolean(acts?.active)});
acts = createActivities({purr: () => ambience?.purr(), wind: () => climate.state.wind, breeze: () => ambience?.breeze(), scene, camera, walk, player, life, village, crops, fishing, garden, entrance,
  getMonth: () => Number(monthSel.value), getSky: () => climate.skyName(),
  onStop: () => { if (walk.enabled) setFirstPerson(life.firstPerson); }});
const endFishing = fishing.stop;
fishing.stop = () => { endFishing(); if (walk.enabled) setFirstPerson(life.firstPerson); };

const monthSel = document.getElementById('v2-month');
const presetSel = document.getElementById('v2-preset');
const viewSel = document.getElementById('v2-view');
for (const name of Object.keys(village.data.sky)) presetSel.add(new Option(name, name));
for (const name of Object.keys(village.data.views)) viewSel.add(new Option(name, name));
presetSel.add(new Option('（日历 calendar）', ''), 0);
// the calendar: month, hour and weather (the developer sky presets override it when chosen)
climate = createClimate({thunder: () => ambience?.thunder(), scene, camera, village, sky, quality: () => Q, sounds,
  onMonth: (m) => { monthSel.value = String(m); applyMonth(); landing?.setSeason(village.data.seasonOfMonth[String(m)]); }});
monthSel.value = String(climate.month);
// Phase 10: the villagers, the little open world (money, shop, errands, old things, supper) and the old camera
const hourNow = () => climate.state.hour, monthNow = () => Number(monthSel.value), skyNow = () => climate.skyName();
bootMark('villagers');
people = createPeople({festivalOn:()=>festival?.on, sweepSound: (x,z) => ambience?.sweep(x,z), scene, templates: villagerTemplates, walk, player, village, getHour: hourNow, getMonth: monthNow, getSky: skyNow});
acts.all.push(createWheatEvening(acts.api,climate,()=>ambience));
acts.all.push(createEaves(acts.api,climate,()=>ambience));
acts.all.push(createRooftop(acts.api,climate,()=>ambience));
acts.all.push(createFan(acts.api,climate));
acts.all.push(createEvening(acts.api,people,hourNow,()=>ambience));
bootMark('people');
story = createStory({supperSound: () => ambience?.bowls(), scene, camera, walk, player, life, village, people, acts, sounds, getHour: hourNow, getMonth: monthNow, getSky: skyNow, creatureTemplates: templates});
const guide = createGuide({walk, player, life, acts, fishing, story, getFestival: () => festival});
photo = createPhoto({renderer, scene, camera, render: () => post.render(camera), getMonth: monthNow, getHour: hourNow, sounds, isWalking: () => walk.enabled && !glider.active});
const traffic = createTraffic({ringBell: (x,z) => ambience?.bell(x,z), scene, village, walk, player, villagerTemplates, sounds, getHour: hourNow, getSky: skyNow});
bootMark('traffic');
// after the village is on screen: flowers, grass, the festival, one at a time in the idle moments while the map
// (or the glide in) is showing; host.dataset.full says when everything is there (the clip captures wait for it)
const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), {timeout: 400}) : setTimeout(r, 30)));
async function loadLater() {
  // warm the shaders up in the background (in parallel where the browser can), so the first look round is smooth
  const warm = async () => {
    if (!renderer.compileAsync) return;
    // while the painted map covers the canvas, show everything for a moment (the boy, the villagers, the festival
    // pieces...) so their shaders are built too; the drawing loop rests meanwhile, so nothing of it is seen
    const onMap = document.body.dataset.mode === 'map', hidden = [];
    if (onMap) { renderer.setAnimationLoop(null); scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); }
    try { await renderer.compileAsync(scene, camera); } catch { /* older browsers: they compile on first sight */ }
    if (onMap) { for (const o of hidden) o.visible = false; renderer.setAnimationLoop(tick); }
  };
  await warm();
  await idle();
  water = createWater({scene, village, life, camera}); bootMark('water');
  await idle();
  flora = createFlora(scene, village, crops); flora.setRadius(Q.flora); bootMark('flora');
  await idle();
  grass = createGrass(scene, village, crops); grass.setQuality(Q); bootMark('grass');
  await idle();
  festival = createFestival({scene, camera, village, walk, player, climate, villagerTemplates, sounds, getHour: hourNow}); bootMark('festival');
  await warm();
  host.dataset.full = 'true';
}
acts.addJournal(story.journalHtml);
acts.addJournal(photo.journalHtml);
presetSel.value = params.get('sky') || '';
let pondNear = 999, pondT = 0;
const crowns = acts.all.find(a => a.id === 'shade').crowns;
ambience = createAmbience({button: climate.soundBtn, getState: () => {
  const st = climate.state;
  return {month: st.month, hour: st.hour, el: st.sun.el, weather: st.override ? 'clear' : st.weather, wind: st.wind, rain: st.rain, afterRain: st.afterRain,
    crowns, speaker: acts.active ? null : people.speaker,
    supper:supperAt(st.hour), underEaves:acts.current?.id==='eaves', fanning:acts.current?.id==='fan',
    listener: walk.enabled ? (['eaves','fan'].includes(acts.current?.id)?camera:player) : null,
    nearWater: pondNear, outdoors: camera.position.y < 60};
}});

function applyQuality() {
  Q = QUALITY[tierName()];
  host.dataset.quality = tierName();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixelRatio));
  post.setEnabled(tierName() === 'high');
  resize();
  sky.sun.shadow.mapSize.set(Q.shadowMap, Q.shadowMap);
  sky.sun.shadow.map?.dispose();
  sky.sun.shadow.map = null;
  const c = sky.sun.shadow.camera;
  c.left = c.bottom = -Q.shadowExtent; c.right = c.top = Q.shadowExtent;
  c.updateProjectionMatrix();
  village.setQuality(Q);
  crops.setRadii(Q.crops);
  flora?.setRadius(Q.flora);
  grass?.setQuality(Q);
  applySky();
}
function applyMonth() {
  host.dataset.season = village.setMonth(Number(monthSel.value));
  nature.setMonth(Number(monthSel.value), camera.position);
  garden.setMonth(Number(monthSel.value));
}
function applySky() {
  climate.applySky();  // the calendar's sky (or the chosen preset), fog for the quality tier, clouds
}
function goView(name) {
  const v = village.data.views[name];
  if (!v) return;
  const target = new THREE.Vector3().fromArray(v.target);
  if (v.position[1] < 3) {
    const d = target.clone().sub(new THREE.Vector3().fromArray(v.position));
    startWalking(v.position[0], v.position[2], Math.atan2(-d.x, -d.z));
  } else {
    if (walk.enabled) walk.exit();
    camera.position.fromArray(v.position);
    controls.target.copy(target);
    if (v.ortho) controls.target.set(v.position[0], 0, v.position[2] - 0.01);
    camera.lookAt(controls.target);
  }
}
// ---------------------------------------------------------------- main page: maps and the paraglider landing
const glider = createGlider(scene, camera);
const backBtn = document.getElementById('v2-back');
const where = document.getElementById('v2-where');
let lastMode = 'map';
const landing = createLanding({
  data: village.data, camera, renderer,
  getSeason: () => village.data.seasonOfMonth[monthSel.value],
  onLand: (x, z, place) => land(x, z, place),
});
const courtyard = createCourtyard(scene, village, life, people, acts, ambience, climate);
const drips=createDrips(scene,ambience);
const lane = dressLane(scene, village.data.nav.ground);
const familyHome = createHome(scene);
const hearths = createHearths(scene, village);
const memories = createMemories({fishing, ambience, player, climate});
let hidePlace;
const summer = document.createElement('button');
summer.type = 'button';
summer.className = 'v2-summer';
summer.textContent = '夏日归途 · Summer walk';
summer.title = '七月傍晚五点半 · July, 5:30 pm';
document.querySelector('.v2-mode').append(summer);
const valleyFrame=installGate(acts,land,renderer,ambience);
let beforeSummer;
summer.addEventListener('click', () => {
  const s = climate.state;
  beforeSummer = {month:s.month, hour:s.hour, choice:s.choice, override:s.override, runs:s.runs};
  climate.setRunning(false);
  climate.setMonth(7);
  climate.setWeather('clear');
  climate.setHour(17.5);
  land(-62,93.2,{id:'summer-walk',zh:'夏日归途',en:'Summer walk',look:[-43,94]});
});
function land(x, z, place) {
  clearTimeout(hidePlace);
  memories.leave();
  lastMode = landing.mode === 'flying' ? lastMode : landing.mode;
  landing.hideAll();
  if (walk.enabled) walk.exit();
  controls.enabled = false;
  backBtn.hidden = false;
  where.textContent = `${place.zh} · ${place.en}`;
  where.hidden = false;
  host.dataset.navigationMode = 'glide';
  const facing = place.look ? new THREE.Vector3(place.look[0] - x, 0, place.look[1] - z) : null;
  glider.fly(new THREE.Vector3(x, 0, z), {
    groundY: village.data.nav.ground, facing,
    onLand: (lx, lz, yaw) => {
      if (place.id === 'summer-walk') {
        document.body.dataset.summerWalk='1';
        climate.setRunning(true);
        traffic.startEvening();
      }
      startWalking(lx, lz, yaw);
      hidePlace = setTimeout(() => { where.hidden = true; }, 2500);
    },
  });
}
function backToMap() {
  glider.cancel();
  clearTimeout(hidePlace);
  memories.leave();
  controls.enabled = true;
  host.dataset.navigationMode = 'orbit';
  camera.fov = 42;
  camera.updateProjectionMatrix();
  if (walk.enabled) walk.exit();
  backBtn.hidden = true;
  where.hidden = true;
  if (beforeSummer) {
    delete document.body.dataset.summerWalk;
    const old=beforeSummer;
    beforeSummer=null;
    climate.setMonth(old.month);
    climate.setWeather(old.choice);
    climate.setHour(old.hour);
    climate.setOverride(old.override);
    climate.setRunning(old.runs);
  }
  goView('overview');
  landing.setMode(lastMode);
  // Run one last update to close walking HUDs before idling on the map.
  lodTimer = 0;
  mapIdle = false;
}
backBtn.addEventListener('click', backToMap);
for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, (e) => {
  if (glider.active && !e.target.closest?.('#v2-back')) glider.skip();
});

monthSel.addEventListener('change', () => climate.setMonth(Number(monthSel.value)));
presetSel.addEventListener('change', () => climate.setOverride(presetSel.value || null));
qualitySel.addEventListener('change', applyQuality);
viewSel.addEventListener('change', () => { landing.hideAll(); backBtn.hidden = false; goView(viewSel.value); });
walkBtn.addEventListener('click', () => {
  if (walk.enabled) walk.exit();
  else startWalking(controls.target.x, controls.target.z, Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z));
});

applyQuality();
applyMonth();
viewSel.value = params.get('view') || 'overview';
goView(viewSel.value);
if (params.get('view')) { landing.hideAll(); backBtn.hidden = false; } else landing.setMode(params.get('mode') === '3d' ? '3d' : 'map');
village.updateLod(camera);
status.textContent = `Ready in ${((performance.now() - t0) / 1000).toFixed(1)} s · quality ${tierName()}`;
host.dataset.ready = 'true';
loadLater();

// ---- the glass dock: the walking tools in one toolbar along the bottom (journal, view, camera, help)
const dock = document.createElement('nav');
dock.className = 'v2-dock';
dock.setAttribute('aria-label', 'Tools');
dock.hidden = true;
document.body.append(dock);
for (const [id, key] of [['v2-journal-btn', 'J'], ['v2-person', 'V'], ['v2-photo-btn', 'P']]) {
  const b = document.getElementById(id);
  if (!b) continue;
  if (id === 'v2-photo-btn') b.innerHTML = '📷 <span class="v2-dock-label">相机 Camera</span>';
  if (id === 'v2-journal-btn') b.innerHTML = '📖 <span class="v2-dock-label">日记 Journal</span>';
  if (!b.querySelector('kbd')) b.insertAdjacentHTML('beforeend', ` <kbd>${key}</kbd>`);
  dock.append(b);
}
const helpBtn = document.createElement('button');
helpBtn.type = 'button';
helpBtn.innerHTML = '❔ <span class="v2-dock-label">操作 Keys</span> <kbd>?</kbd>';
helpBtn.title = 'Show the keys (?)';
dock.append(helpBtn);
const focusBtn = document.createElement('button');
focusBtn.type = 'button';
focusBtn.title = '静看 Focus (H)';
focusBtn.innerHTML = '◯ <span class="v2-dock-label">静看 Focus</span> <kbd>H</kbd>';
dock.append(focusBtn);
const restore = document.createElement('button');
restore.type = 'button';
restore.className = 'v2-restore';
restore.textContent = '◉ 显示界面 · Show HUD';
document.body.append(restore);
let manualFocus = false, quietSince = performance.now();
function showHud() {
  manualFocus = false;
  quietSince = performance.now();
  delete document.body.dataset.focus;
}
function toggleFocus() {
  if (document.body.dataset.focus) return showHud();
  if (!freeWalking() || fishing.journalOpen) return;
  delete document.body.dataset.help;
  manualFocus = true;
  document.body.dataset.focus = 'manual';
  renderer.domElement.focus({preventScroll:true});
}
focusBtn.onclick = toggleFocus;
restore.onclick = showHud;
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select')) return;
  if (e.code === 'KeyH') toggleFocus();
  else if (e.code === 'Escape' || e.key === '?') showHud();
});
for (const name of ['pointerdown','wheel','keydown']) {
  addEventListener(name, e => {
    quietSince = performance.now();
    if (document.body.dataset.focus === 'festival' && e.target !== restore && e.code !== 'KeyH') showHud();
  }, {capture:true, passive:true});
}
function updateFocus() {
  if (!freeWalking() || fishing.journalOpen) {
    if (manualFocus || document.body.dataset.focus) showHud();
    return;
  }
  if (manualFocus) return;
  const night = hourNow() >= 17.5 || hourNow() < 5.5;
  if (!festival?.on || !night || life.kid.speed > .06 || document.body.dataset.help ||
      document.querySelector('.v2-cal-chip[aria-expanded="true"]')) {
    quietSince = performance.now();
    if (document.body.dataset.focus) showHud();
  } else if (!document.body.dataset.focus && performance.now()-quietSince > 4500) {
    document.body.dataset.focus = 'festival';
  }
}
const toggleHelp = () => { if (document.body.dataset.help) delete document.body.dataset.help; else document.body.dataset.help = '1'; };
helpBtn.addEventListener('click', toggleHelp);
addEventListener('keydown', (e) => { if (e.key === '?' && !e.target.closest?.('input, textarea')) toggleHelp(); });
let wasWalking = false, sessionHelpShown = false;
function hudState() {
  const walking = walk.enabled && !glider.active;
  dock.hidden = !walking;
  updateFocus();
  if (walking) document.body.dataset.walking = '1'; else delete document.body.dataset.walking;
  if (walking && !wasWalking && !sessionHelpShown) {
    sessionHelpShown = true;
    if (!beforeSummer && !document.querySelector('.v2-coach:not([hidden])')) {
      document.body.dataset.help = '1';
      setTimeout(() => delete document.body.dataset.help, 4000);
    }
  }
  wasWalking = walking;
  if (toonUniforms.uNightGlow.value > 0.5) document.body.dataset.night = '1'; else delete document.body.dataset.night;
}

function buildState() {
  if (!build.played && document.body.dataset.mode && document.body.dataset.mode !== 'map') build.play(-31, 111, 7);
}
function postState() {
  post.update({sunEl: climate.state.sun.el, night: toonUniforms.uNightGlow.value, height: camera.position.y - village.data.nav.ground});
}
// the grass parts round the child's feet
function feetInGrass() {
  const feet = life?.child?.root;
  if (walk.enabled && feet) toonUniforms.uPlayer.value.set(feet.position.x, feet.position.y, feet.position.z);
  else toonUniforms.uPlayer.value.y = -999;
}
// crops only matter near the ground
function updateCrops() {
  const low = camera.position.y < 40;
  scene.getObjectByName('crops near the player').visible = low;
  if (flora) flora.root.visible = low;
  if (grass) grass.root.visible = low;
  if (low) { crops.update(camera, Number(monthSel.value)); flora?.update(camera, Number(monthSel.value)); grass?.update(camera, Number(monthSel.value)); }
}

// test and debugging hook: render one frame on demand (the loop pauses while the page is hidden)
window.__sv2 = {
  renderer, scene, camera, player, village, walk, crops, get flora() { return flora; }, get grass() { return grass; }, water: () => water, nature, build, garden, island, entrance, avatar: () => avatar, guide: () => guide, boot: BOOT, goView, startWalking, QUALITY, glider, landing, land, backToMap,
  life: () => life, setFirstPerson, fishing: () => fishing, acts: () => acts,
  setMonth: (m) => climate.setMonth(m),
  setSky: (n) => { presetSel.value = n; climate.setOverride(n || null); },
  setHour: (h) => climate.setHour(h),
  setWeather: (w) => climate.setWeather(w),
  climate: () => climate, ambience: () => ambience, nightLights: () => nightLights,
  people: () => people, story: () => story, photo: () => photo, traffic: () => traffic, festival: () => festival,
  // for the clip capture scripts (scripts/clips): three.js and the rig tools, the villager models
  THREE, rigs: {makeRig, bakeRig, POSE, splitWheels, WHEELS}, villagerTemplates: () => villagerTemplates,
  setQuality: (q) => { qualitySel.value = q; applyQuality(); },
  step(dt = 1 / 60) {
    fishing.update(dt);
    acts.update(dt);
    climate.update(dt, camera);
    nightLights.update(toonUniforms.uNightGlow.value);
    const sdt = dt * fishing.timeScale * acts.timeScale;
    if (glider.active) glider.update(dt); else { walk.update(dt); viewCamera(dt); }
    life.update(sdt, performance.now() / 1000);
    people.update(sdt, performance.now() / 1000, camera);
    story.update(dt, performance.now() / 1000);
    traffic.update(dt, performance.now() / 1000);
    festival?.update(dt, performance.now() / 1000);
    water?.update(dt, camera.position.y < 60);
    garden.update(dt, performance.now() / 1000, camera);
    nature.update(dt, performance.now() / 1000, toonUniforms.uWind.value, toonUniforms.uRain.value);
    nature.updateBugs(dt, performance.now() / 1000, climate.state.hour, ['clear', 'fair', 'sunny', 'cloudy'].includes(climate.state.override ? 'clear' : climate.state.weather) && toonUniforms.uRain.value < 0.1);
  },
  frame() {
    build.skip();  // captures and tests see the finished village
    syncAvatar();
    renderer.info.reset();
    feetInGrass();
    sky.follow(camera);
    village.updateLod(camera);
    updateCrops();
    postState();
    post.render(camera);
    const r = renderer.info.render;
    return {calls: r.calls, triangles: r.triangles, crops: crops.count()};
  },
};

// ---------------------------------------------------------------- loop
renderer.info.autoReset = false;  // count the whole frame, shadow pass included
const timer = new THREE.Timer();
let lodTimer = 0, mapIdle = false;
const info = document.getElementById('v2-info');
let frameMs = 16, lagT = 0;
const tick = () => {
  renderer.info.reset();
  timer.update();
  const raw = timer.getDelta(), dt = Math.min(raw, 0.1);
  if(valleyFrame(dt))return;
  // The opaque map owns the whole screen. Keep the calendar and sound alive.
  const covered = document.body.dataset.mode === 'map' && !walk.enabled && !glider.active;
  if (covered && mapIdle) {
    climate.update(dt, camera);
    ambience.update(dt);
    return;
  }
  mapIdle = covered;
  frameMs = frameMs * 0.9 + raw * 1000 * 0.1;
  fishing.update(dt);
  acts.update(dt);
  climate.update(dt, camera);
  ambience.update(dt);
  nightLights.update(toonUniforms.uNightGlow.value);
  if ((pondT -= dt) <= 0) {
    pondT = 1;
    const p = nearestPond(village.data, camera.position.x, camera.position.z);
    pondNear = p ? p.e.d : 999;
    presetSel.value = climate.state.override ?? '';
  }
  const sdt = dt * fishing.timeScale * acts.timeScale;  // slow motion while a fish leaps
  toonUniforms.uTime.value += sdt;
  if (glider.active) glider.update(dt);
  else if (walk.enabled) { walk.update(dt); viewCamera(dt); }
  else controls.update();
  life.update(sdt, timer.getElapsed());
  people.update(sdt, timer.getElapsed(), camera);
  story.update(dt, timer.getElapsed());
  traffic.update(dt, timer.getElapsed());
  festival?.update(dt, timer.getElapsed());
  water?.update(sdt, camera.position.y < 60);
  garden.update(sdt, timer.getElapsed(), camera);
  nature.update(sdt, timer.getElapsed(), toonUniforms.uWind.value, toonUniforms.uRain.value);
  nature.updateBugs(sdt, timer.getElapsed(), climate.state.hour, ['clear', 'fair', 'sunny', 'cloudy'].includes(climate.state.override ? 'clear' : climate.state.weather) && toonUniforms.uRain.value < 0.1);
  photo.update();
  guide.update(dt, Boolean(avatar?.jumping));
  feetInGrass();
  courtyard(camera, dt, climate.state.wind);
  drips(dt,camera,climate.state);
  lane(camera, climate.state.month, people.byId('washer'), timer.getElapsed());
  familyHome(dt,camera,player,climate.state);
  hearths(dt, camera, climate.state);
  memories.update(dt, freeWalking() && !avatar?.jumping && !fishing.journalOpen && !document.body.dataset.focus, pondNear);
  landing.updatePins3d();
  sky.follow(camera);
  lodTimer -= dt;
  const sample = lodTimer <= 0;
  if (sample) {
    village.updateLod(camera);
    updateCrops();
    hudState();
    // on the 'auto' setting, a device that keeps missing frames drops to the lighter one (once)
    lagT = qualitySel.value === 'auto' && !autoLow && tierName() === 'high' && timer.getElapsed() > 12 && frameMs > 42 ? lagT + 1 : 0;
    if (lagT >= 6) {
      autoLow = true;
      applyQuality();
      acts?.api?.toast?.('画质已调轻，更流畅\nSwitched to the lighter setting for smoother play', 4);
    }
    island.update(camera, tierName() === 'low');
    lodTimer = 0.4;
  }
  buildState();
  build.update(dt);
  if (sample) postState();
  syncAvatar();
  if (!covered) post.render(camera);
  if (sample) {
    const r = renderer.info.render;
    info.textContent = `${r.calls} draw calls · ${(r.triangles / 1e6).toFixed(2)} M triangles · ${crops.count()} plants · ${grass?.count() ?? 0} tufts`;
    host.dataset.calls = r.calls;
    host.dataset.triangles = r.triangles;
  }
};
renderer.setAnimationLoop(tick);
