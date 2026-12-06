// 坐车进城: wait at the bus stop by the village entrance (../entrance.js). The bus comes along the main road,
// stops, the door folds open, the child climbs in, and the bus pulls away east towards the town and the city.
// Then a card: go on into Nanjing (the owner's illustrated Nanjing site, in a new tab, so the village stays here)
// or get off and walk back into the village.
import * as THREE from 'three';
import {smoothCamera, clamp} from './common.js';
import {CITY_URL, STOP} from '../entrance.js';

export function createCity(api) {
  const {entrance, life, walk} = api;
  const card = document.createElement('section');
  card.className = 'v2-city';
  card.hidden = true;
  card.innerHTML = `<p class="v2-city-kicker">城乡公交 · 开往南京</p><h3>进城去<small>Into the city</small></h3>
    <p>长江、紫金山、幕府山，秦淮河边的老城。<br><span>The Yangtze, the mountains by the river, the old town on the Qinhuai.</span></p>
    <div class="v2-city-row"><a class="v2-city-go" href="${CITY_URL}" target="_blank" rel="noopener">去南京看看 Visit Nanjing ↗</a>
    <button type="button" class="v2-city-back">回村里 Back to the village</button></div>`;
  document.body.append(card);
  const fade = document.createElement('div');
  fade.className = 'v2-city-fade';
  document.body.append(fade);
  const cam = smoothCamera();
  const S = {phase: 'off', t: 0, s: -80, v: 0};
  const back = () => api.finish(null);
  card.querySelector('.v2-city-back').addEventListener('click', back);
  card.querySelector('.v2-city-go').addEventListener('click', () => { api.record('city', (r) => ({...r, trips: (r.trips || 0) + 1})); setTimeout(back, 400); });

  const A = {
    id: 'city', icon: '🚌', zh: '坐车进城', en: 'Bus to the city', pauseWalk: true, priority: 3,
    available() { const k = api.kid(); return entrance.near(k.pos.x, k.pos.z); },
    start() {
      S.phase = 'wait'; S.t = 0; S.s = -48; S.v = 11;
      entrance.bus.visible = true;
      entrance.place(S.s);
      cam.reset();
      api.say('等车', 'Waiting for the bus…');
      api.action('…', {disabled: true});
      api.meter(null);
    },
    stop() {
      entrance.bus.visible = false;
      card.hidden = true;
      fade.classList.remove('on');
      life.child.root.visible = !life.firstPerson;
      // back on the pavement at the stop
      const k = api.kid();
      walk.place(STOP.x, k.pos.y + walk.eyeHeight, STOP.z - 1.2, Math.PI / 2 + entrance.busYaw, 0);
      S.phase = 'off';
    },
    press() { if (S.phase === 'card') api.finish(null); },
    release() {},
    end() { api.finish(null); },
    update(dt) {
      S.t += dt;
      const E = entrance;
      if (S.phase === 'wait' || S.phase === 'arrive') {
        // in from the west, slowing to a stop beside the shelter
        S.phase = 'arrive';
        S.v = Math.max(1.0, Math.min(11, Math.sqrt(2 * 3.0 * -S.s)));  // cruising in, then braking evenly to the stop
        S.s = Math.min(0, S.s + S.v * dt);
        if (S.s > -0.05) { S.phase = 'door'; S.t = 0; api.sounds.beep(); }
      } else if (S.phase === 'door') {
        E.door.position.x = 3.2 - clamp(S.t / 0.6, 0, 1) * 0.9;
        if (S.t > 1.4) { S.phase = 'board'; S.t = 0; life.child.root.visible = false; api.sounds.creak(); }
      } else if (S.phase === 'board') {
        E.door.position.x = 2.3 + clamp(S.t / 0.6, 0, 1) * 0.9;
        if (S.t > 1.0) { S.phase = 'go'; S.t = 0; api.sounds.hum?.(true); }
      } else if (S.phase === 'go') {
        S.v = Math.min(14, S.v + dt * 3.2);
        S.s += S.v * dt;
        if (S.t > 2.4) fade.classList.add('on');
        if (S.t > 3.6) { S.phase = 'card'; api.sounds.hum?.(false); card.hidden = false; api.action('回村 Back · Esc'); }
      }
      E.place(S.s);
      for (const w of E.wheels) w.rotation.z -= S.v * dt / 0.5 * (S.phase === 'door' || S.phase === 'board' ? 0 : 1);
      api.say(S.phase === 'card' ? '到站了' : '车来了', S.phase === 'card' ? 'Next stop: the city.' : 'Here comes the bus.');
    },
    camera(c, dt) {
      // from the far side of the road, looking back at the shelter and the bus; then following the bus away
      const E = entrance, b = E.bus.position;
      const side = new THREE.Vector3(-E.dir.z, 0, E.dir.x);  // towards the shelter
      const focus = S.phase === 'go' || S.phase === 'card' ? b.clone() : new THREE.Vector3(STOP.x, b.y, STOP.z - 1.5);
      const pos = focus.clone().addScaledVector(side, -11).addScaledVector(E.dir, -4).setY(b.y + 3.2);
      cam.update(c, pos, focus.clone().setY(b.y + 1.4), dt, 2);
    },
    state: S,
  };
  return A;
}
