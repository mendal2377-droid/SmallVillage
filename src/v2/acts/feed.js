import * as THREE from 'three';
import {smoothCamera} from './common.js';

// Three small fans of rice, one for each bird. Keep the ground clear between handfuls.
export function createFeed(api) {
  const cam = smoothCamera(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const y = .2; // raised courtyard paving
  const grain = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial(), 36);
  grain.visible = false;
  grain.frustumCulled = false;
  api.scene.add(grain);
  const seed = new THREE.Object3D();
  const kernels = Array.from({length:36}, (_, i) => {
    grain.setColorAt(i, new THREE.Color([0xffcf62, 0xffedb0, 0xd38b39][i % 3]));
    return {};
  });
  let flock, age, round, origin;
  function scatter() {
    if (age < 5) return;
    age = 0;
    round++;
    api.sounds.whoosh();
    api.action('等一等 Wait', {disabled:true});
    api.say('咕咕，来吃米。', 'Here, girls…');
    flock.forEach((a, i) => {
      const x = -31.6 + (i - 1) * .51 + (round % 2 ? -.12 : .12);
      const z = 110.85 + (i === 1 ? -.18 : .03);
      const yaw = Math.PI + (1 - i) * .7;
      a.goal = null;
      a.speed = a.react = a.fly = 0;
      a.wait = Infinity;
      a.feeding = {age:0, yaw, delay:[.26, 1.65, .62][i], target:
        new THREE.Vector3(x + .29 * Math.sin(yaw), y, z + .29 * Math.cos(yaw))};
      for (const k of kernels.slice(i * 12, i * 12 + 12)) {
        k.x = x + (Math.random() - .5) * .35;
        k.z = z + (Math.random() - .5) * .31;
        k.flight = .48 + Math.random() * .24;
      }
    });
    grain.visible = true;
  }
  return {
    id:'feed', icon:'🌾', zh:'喂鸡', en:'Feed hens', pauseWalk:true, priority:4,
    available() {
      const {x,z} = api.player.position;
      return x > -35 && x < -29 && z > 111.75 && z < 114.5 &&
        !api.night() && !api.wet() && !api.fishing.journalOpen;
    },
    start() {
      document.body.dataset.feed = 'yard';
      cam.reset();
      flock = api.life.animals.filter(a => a.yard);
      origin = api.kid().pos;
      round = 0;
      age = Infinity;
      api.say('手心里还攥着一把米。', 'A handful of rice in your palm.');
      api.action('撒一把 Scatter · E');
    },
    press:scatter,
    update(dt) {
      if (!Number.isFinite(age)) return;
      const prev = age;
      age += dt;
      for (const t of [.49,.55,.67]) if (prev < t && age >= t) api.sounds.grain();
      for (const a of flock) {
        const f = a.feeding;
        if (prev < f.delay && age >= f.delay) {
          a.goal = f.target;
          api.sounds.hen();
        }
        if (age >= f.delay && !a.goal) {
          if (f.age === 0 && a.sp === 'hen white') {
            api.say('白的那只，总要给它留一点。', 'Always save a little for the white one.');
            if (round === 1) api.record('feed', () => ({month:api.month()}));
          }
          f.age += dt;
          a.wait = Infinity;
        }
      }
      if (prev < 5 && age >= 5) api.action('再撒一把 Scatter · E');
      if (!grain.visible) return;
      let n = 0;
      for (let i = 0; i < kernels.length; i++) {
        const k = kernels[i], f = flock[Math.floor(i / 12)].feeding;
        if (f.age > .23 + Math.floor(i % 12 / 3) * .70) continue;
        const u = Math.min(1, age / k.flight), bounce = Math.min(1, (age - k.flight) * 6);
        const h = u < 1 ? (1-u) * (.84 + 1.45 * u) : .27 * bounce * (1-bounce);
        seed.position.set(THREE.MathUtils.lerp(origin.x, k.x, u), y + .016 + h,
          THREE.MathUtils.lerp(origin.z, k.z, u));
        seed.rotation.y = i * 2.4;
        seed.scale.set(.025,.012,.015);
        seed.updateMatrix();
        grain.setMatrixAt(n++, seed.matrix);
      }
      grain.count = n;
      grain.instanceMatrix.needsUpdate = true;
      grain.visible = n > 0;
    },
    camera(camera,dt) {
      api.life.child.root.visible = false;
      const narrow = camera.aspect < 1;
      eye.set(-31.6,y + (narrow ? 1.62 : .88), narrow ? 114.38 : 112.48);
      look.set(-31.6,y + .06,110.95);
      cam.update(camera,eye,look,dt,4);
    },
    stop() {
      delete document.body.dataset.feed;
      grain.visible = false;
      for (const a of flock) if (a.feeding) {
        a.feeding = null;
        a.goal = null;
        a.wait = .5 + Math.random();
        a.cool = 2;
      }
    },
  };
}
