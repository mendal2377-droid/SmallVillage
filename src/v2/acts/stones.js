import * as THREE from 'three';
import {nearestPond, inside, particles, smoothCamera, toon} from './common.js';

export function createStones(api) {
  const group = new THREE.Group();
  group.visible = false;
  api.scene.add(group);
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(.105), toon(0x584639));
  stone.name = 'Skipping pebble';
  stone.scale.set(1,.35,.78);
  group.add(stone);
  const spray = particles(group, {n:64, size:.067, color:0xfff8de});
  const geometry = new THREE.RingGeometry(.955,1,48).rotateX(-Math.PI/2);
  const rings = Array.from({length:8}, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color:0xfff6d9, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    }));
    group.add(mesh);
    return mesh;
  });
  const cam = smoothCamera(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const side = new THREE.Vector3(), origin = new THREE.Vector3();
  let bank, reach, state, hold, speed, distance, height, vy, skips, elapsed, rest, elapsedReturn;
  const frozen = () => [12,1,2].includes(api.month());
  function water() {
    if (frozen() || api.fishing.journalOpen) return null;
    const {x,z} = api.player.position;
    const b = nearestPond(api.village.data,x,z);
    if (!b || b.inside || b.e.d > 4.5) return null;
    // Stop before the far shore, even on the narrow arms of a pond.
    const {p,n} = b.e;
    let d = .5;
    while (d < 22 && inside([p.x+n.x*d,p.z+n.z*d], b.P.outline)) d += .5;
    return d >= 9 ? {b,limit:d-1} : null;
  }
  // A small splash sends nearby waterfowl paddling sideways, away from the next ripple.
  function clearWater() {
    const n = bank.e.n;
    for (const a of api.life.animals) {
      if (a.pose !== 'swim') continue;
      const dx = a.pos.x-origin.x, dz = a.pos.z-origin.z;
      const along = dx*n.x + dz*n.z, across = dx*side.x + dz*side.z;
      if (along < 1 || along > Math.min(reach+1,17) || Math.abs(across) > 2.3) continue;
      const dir = across < 0 ? -1 : 1;
      const x = a.pos.x + side.x*dir*.55, z = a.pos.z + side.z*dir*.55;
      if (!inside([x,z],bank.P.outline)) continue;
      a.react = 0;
      a.cool = 1;
      a.goal ??= a.pos.clone();
      a.goal.set(x,a.pos.y,z);
      a.paddle = 1;
    }
  }
  function phase(s) {
    state = document.body.dataset.stones = s;
  }
  function place() {
    stone.position.copy(origin).addScaledVector(bank.e.n,distance);
    stone.position.y += height;
  }
  function ready() {
    phase('ready');
    api.say('挑一块扁扁的石头。','Hold a little longer to throw farther.');
    distance = 1.6;
    height = .79;
    hold = skips = 0;
    stone.rotation.set(0,0,0);
    stone.visible = true;
    place();
    api.action('按住 · Hold');
  }
  function splash(last) {
    const ring = rings[skips % rings.length];
    ring.position.copy(stone.position).setY(origin.y+.022);
    ring.userData.birth = elapsed;
    ring.visible = true;
    for (let i=0; i<12; i++) {
      const v = .6 + Math.random()*1.25;
      spray.emit(ring.position.x,ring.position.y,ring.position.z,
        Math.cos(i*2.4)*.83 + bank.e.n.x*.8,v,Math.sin(i*2.4)*.83 + bank.e.n.z*.8,2*v/9.81);
    }
    if (last) api.sounds.plop();
    else api.sounds.skipStone(speed);
  }
  return {
    id:'stones', icon:'◌', zh:'打水漂', en:'Skip stones', pauseWalk:true, priority:3,
    available:() => Boolean(water()),
    start() {
      const route = water();
      if (!route) return api.finish();
      bank = route.b;
      reach = route.limit;
      origin.copy(bank.e.p).setY(bank.P.water);
      side.set(-bank.e.n.z,0,bank.e.n.x);
      cam.reset();
      elapsed = 0;
      group.visible = true;
      ready();
    },
    press() {
      if (state !== 'ready') return;
      phase('hold');
      api.say('手腕放松。','A loose wrist, a low throw.');
      api.action('松手 · Release');
    },
    release() {
      if (state !== 'hold') return;
      phase('flight');
      speed = 6.6 + 4.6 * hold;
      vy = 0;
      api.sounds.whoosh();
      api.action('听 · Listen', {disabled:true});
      api.say('一、二……','One, two…');
    },
    update(dt) {
      if (frozen()) return api.finish();
      elapsed += dt;
      clearWater();
      spray.update(dt);
      if (state === 'hold') {
        hold = Math.min(1,hold + dt / .95);
        distance = 1.6 - .16*hold;
        height = .79 + .1*hold;
        place();
        stone.position.addScaledVector(side,-.14*hold);
        stone.rotation.z = -.23*hold;
      } else if (state === 'flight') {
        // Integrate right up to each water contact. Carry leftover frame time into the rebound.
        let remaining = dt;
        hold = Math.max(0,hold - dt*5);
        while (remaining > 0 && state === 'flight') {
          const contact = (vy + Math.sqrt(vy*vy + 19.62*height))/9.81;
          const step = Math.min(remaining,contact);
          distance += speed*step;
          height = Math.max(0,height + (vy-4.905*step)*step);
          vy -= 9.81*step;
          stone.rotation.y += step*28;
          stone.rotation.z = .1*Math.sin(elapsed*18);
          place();
          stone.position.addScaledVector(side,-.14*hold);
          remaining -= step;
          if (step < contact) break;
          height = 0;
          speed *= .81;
          vy = 2.36 * .81**skips;
          const last = speed < 3.25 || distance + speed*2*vy/9.81 > reach;
          splash(last);
          if (last) {
            phase('rest');
            stone.visible = false;
            rest = 0;
            if (!api.diary.stones) api.record('stones',()=>({month:api.month()}));
            api.say('石头沉了，水纹还在走。','The stone sinks. The rings travel on.');
          } else skips++;
        }
      } else if (state === 'rest') {
        rest += dt;
        if (rest > 1.65) {
          phase('return');
          rest = distance;
          elapsedReturn = 0;
        }
      } else if (state === 'return') {
        elapsedReturn += dt;
        const u = Math.min(1,elapsedReturn/1.15);
        distance = THREE.MathUtils.lerp(rest,1.6,u*u*(3-2*u));
        if (u === 1) ready();
      }
      for (const r of rings) if (r.visible) {
        const age = (elapsed-r.userData.birth)/2.4;
        r.visible = age < 1;
        r.scale.setScalar(.1+1.18*age);
        r.material.opacity = .9*Math.max(0,1-age)**1.4;
      }
    },
    camera(camera,dt) {
      const n = bank.e.n, portrait = camera.aspect < 1;
      const focus = Math.max(1.6,distance);
      eye.copy(origin).addScaledVector(n, Math.max(.45,focus-3.7)).addScaledVector(side,portrait ? -.85 : -1.65);
      eye.y += portrait ? 1.7 : 1.54;
      look.copy(origin).addScaledVector(n,focus + .4 * Math.max(0, 2.6-focus));
      look.y += .38;
      cam.update(camera,eye,look,dt,8);
    },
    stop() {
      group.visible = false;
      for (const r of rings) r.visible = false;
      spray.clear();
      state = null;
      delete document.body.dataset.stones;
    },
  };
}
