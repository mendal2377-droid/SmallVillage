// In the vegetable garden (../garden.js):
//  浇水摘菜: fill the bucket at the channel (or work the hand pump), carry it along the beds and water them
//   (press), and in summer and autumn pick what is ripe (B): tomatoes, aubergines, chillies, cucumbers, cabbages.
//  静心: sit on a low stool among the beds and do nothing at all. The view drifts slowly round the beds, the
//   panels go away, a ring breathes in and out (four counts in, six out) and now and then a quiet line comes and
//   goes: the wind on the leaves, the water in the channel, a butterfly, Mum calling from the yard.
import * as THREE from 'three';
import {toon, rnd, clamp, particles, hand, smoothCamera} from './common.js';
import {GARDEN, inGarden} from '../garden.js';
import {onIsland} from '../island.js';

const RIPE = {tomato: ['fruit', 'late'], aubergine: ['fruit'], chilli: ['fruit', 'late'], trellis: ['fruit'], napa: ['late', 'winter'], bokchoy: ['grow', 'fruit', 'late'], scallion: ['grow', 'fruit', 'late']};
const NAME = {tomato: ['西红柿', 'a tomato', '🍅'], aubergine: ['茄子', 'an aubergine', '🍆'], chilli: ['辣椒', 'a chilli', '🌶'], trellis: ['黄瓜', 'a cucumber', '🥒'],
  napa: ['大白菜', 'a napa cabbage', '🥬'], bokchoy: ['小白菜', 'some bok choy', '🥬'], scallion: ['葱', 'a few scallions', '🧅']};

export function createGardenWork(api) {
  const {scene, life, garden} = api;
  const ground = () => api.village.data.nav.ground;
  const bucket = new THREE.Group();
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.18, 12, 1, true), toon(0x4a78a8));
  pail.material.side = THREE.DoubleSide;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x6aa0b8}));
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.006, 4, 12, Math.PI), toon(0x777777));
  bail.position.y = 0.09;
  bucket.add(pail, fill, bail);
  bucket.visible = false;
  scene.add(bucket);
  const drops = particles(scene, {n: 160, color: 0xbfe2f0, size: 0.06, opacity: 0.85, gravity: -7, floor: ground() + 0.12});
  const S = {water: 0, watered: new Set(), picked: 0, pump: 0, t: 0};
  const near = (k, r) => {
    let best = null, bd = r;
    for (const p of garden.plants) {
      const d = Math.hypot(p.x - k.front.x, p.z - k.front.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  };
  const kid = () => { const k = api.kid(); k.front = k.pos.clone().addScaledVector(k.fw, 0.7); return k; };
  const atChannel = (k) => Math.abs(k.pos.x - GARDEN.channelX) < 1.25 && inGarden(k.pos.x, k.pos.z);
  const atPump = (k) => garden.pump.position.distanceTo(k.pos.clone().setY(garden.pump.position.y)) < 1.4;

  const A = {
    id: 'garden', icon: '🪣', zh: '浇水摘菜', en: 'Water and pick', pauseWalk: false, priority: 2,
    available() {
      const k = api.kid();
      return inGarden(k.pos.x, k.pos.z, -0.3) && !api.wet() && !api.night() && ![12, 1, 2].includes(api.month());
    },
    start() {
      S.water = 0; S.watered.clear(); S.picked = 0; S.t = 0;
      bucket.visible = true;
      api.second(RIPE_NOW() ? '🧺 摘 Pick · B' : null);
      api.say('去水渠舀水', 'Fill the bucket at the channel (or the pump), then water the beds.');
    },
    stop() {
      bucket.visible = false;
      drops.clear();
      if (S.watered.size || S.picked) {
        api.record('garden', (r) => ({...r, beds: (r.beds || 0) + S.watered.size, picked: (r.picked || 0) + S.picked}));
        api.toast(S.picked ? `🧺 摘了 ${S.picked} 样菜，带回家给妈妈。\nPicked ${S.picked}; home they go, for Mum.` : `💧 浇了 ${S.watered.size} 垄菜。\nWatered ${S.watered.size} rows.`);
      }
    },
    press() {
      const k = kid();
      if (atPump(k)) { S.pump = 0.5; api.sounds.creak(); S.water = 1; api.sounds.splash(0.6); return; }
      if (atChannel(k)) { S.water = 1; api.sounds.splash(0.5); return; }
      if (S.water <= 0.01) { api.say('桶空了', 'The bucket is empty. Back to the channel.'); return; }
      const p = near(k, 1.2);
      if (!p) { api.say('走到菜垄边上', 'Stand at a bed to water it.'); return; }
      S.water = Math.max(0, S.water - 0.25);
      const key = `${p.bed}|${p.x < GARDEN.path ? 'w' : 'e'}|${Math.round(p.x)}`;
      S.watered.add(key);
      garden.wet(k.front.x, p.z);
      const from = hand(life, 'R');
      for (let i = 0; i < 26; i++) drops.emit(from.x, from.y, from.z, k.fw.x * (1.2 + rnd()) + (rnd() - 0.5) * 0.6, 1 + rnd() * 0.6, k.fw.z * (1.2 + rnd()) + (rnd() - 0.5) * 0.6, 1.2);
      api.sounds.splash(0.3);
    },
    release() {},
    second() {
      const k = kid(), p = near(k, 1.1);
      if (!p || !RIPE[p.kind]?.includes(p.state)) { api.say('这儿没有熟的', 'Nothing ripe just here.'); return; }
      S.picked++;
      const [zh, en, icon] = NAME[p.kind];
      api.sounds.pick();
      api.say(`${icon} 摘了${zh}`, `You picked ${en}.`);
    },
    always(dt) { drops.update(dt); },
    update(dt) {
      S.t += dt;
      const k = kid();
      const h = hand(life, 'R');
      bucket.position.set(h.x, h.y - 0.12, h.z);
      fill.visible = S.water > 0.02;
      fill.position.y = -0.08 + S.water * 0.14;
      if (S.pump > 0) {
        S.pump -= dt;
        garden.handle.rotation.z = Math.sin(S.pump * 20) * 0.35;
        if (rnd() < 0.7) drops.emit(garden.pump.position.x + 0.3, garden.pump.position.y + 0.7, garden.pump.position.z, 0.6, 0, 0, 0.6);
      } else garden.handle.rotation.z = 0;
      api.meter(S.water, `桶里的水 water ${Math.round(S.water * 100)}% · 浇了 ${S.watered.size} 垄 rows${S.picked ? ` · 摘了 ${S.picked}` : ''}`, '#3f86b0');
      const where = atPump(k) ? '压水 Pump' : atChannel(k) ? '舀水 Scoop' : S.water > 0 ? '浇 Water' : '…';
      api.action(`${where} · E`, {disabled: where === '…'});
      if (!inGarden(k.pos.x, k.pos.z, 1)) api.finish(null);
    },
  };
  const RIPE_NOW = () => [6, 7, 8, 9, 10, 11].includes(api.month());
  return A;
}

// ---------------------------------------------------------------- 静心
const LINES = [
  ['风从菜叶上走过。', 'The wind walks across the leaves.'],
  ['水渠里的水，慢慢地流。', 'The water in the channel runs slowly.'],
  ['泥土是暖的。', 'The soil is warm.'],
  ['远处有鸡叫。', 'A rooster, somewhere far off.'],
  ['什么都不用想。', 'Nothing to think about.'],
  ['阳光照在背上。', 'Sun on your back.'],
  ['妈妈在院子里喊了一声什么。', 'Mum calls something from the yard.'],
  ['叶子上的露水亮晶晶的。', 'Dew shines on the leaves.'],
  ['一切都慢下来了。', 'Everything slows down.'],
  ['小狗趴在脚边睡着了。', 'The dog has fallen asleep at your feet.'],
  ['这就是家。', 'This is home.'],
];
const SEASON_LINES = {
  spring: [['菜苗一天一个样。', 'The seedlings change by the day.']],
  summer: [['黄瓜又长了一截。', 'The cucumbers have grown a little more.'], ['蝴蝶落在辣椒花上。', 'A butterfly settles on the pepper flowers.']],
  autumn: [['白菜卷心了。', 'The cabbages are folding into hearts.'], ['天高了，云淡了。', 'The sky is higher, the clouds thinner.']],
  winter: [['霜落在白菜上。', 'Frost on the cabbages.'], ['地在睡觉，等着春天。', 'The ground is sleeping, waiting for spring.']],
};

export function createStill(api) {
  const {life, garden, walk} = api;
  // the overlay: a breathing ring, a quiet line, and a way back up
  const el = document.createElement('div');
  el.className = 'v2-still';
  el.hidden = true;
  el.innerHTML = `<div class="v2-still-ring"><span></span></div><p class="v2-still-line"><b></b><small></small></p>
    <button type="button" class="v2-still-up">起身 Stand up · Esc</button>`;
  document.body.append(el);
  el.querySelector('.v2-still-up').addEventListener('click', () => api.finish(null));
  const ring = el.querySelector('.v2-still-ring'), ringTxt = ring.querySelector('span'), lineB = el.querySelector('.v2-still-line b'), lineS = el.querySelector('.v2-still-line small'), line = el.querySelector('.v2-still-line');
  const stool = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.26).translate(0, 0.1, 0), toon(0x9a6b42));
  stool.visible = false;
  api.scene.add(stool);
  const cam = smoothCamera();
  const S = {t: 0, breaths: 0, lastPhase: '', lineT: 0, spot: new THREE.Vector3(), yaw: 0, pool: []};
  let trickle = null;
  function startTrickle() {
    const c = api.sounds.context(), noise = api.sounds.noise();
    if (!c || !noise) return;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    src.buffer = noise; src.loop = true;
    f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = 0.9;
    lfo.frequency.value = 0.35; lg.gain.value = 500; lfo.connect(lg).connect(f.frequency);
    g.gain.value = 0.0001; g.gain.setTargetAtTime(0.03, c.currentTime, 2);
    src.connect(f).connect(g).connect(c.destination);
    src.start(); lfo.start();
    trickle = {src, g, lfo, c};
  }
  function stopTrickle() {
    if (!trickle) return;
    const {src, g, lfo, c} = trickle;
    g.gain.setTargetAtTime(0.0001, c.currentTime, 0.6);
    src.stop(c.currentTime + 2); lfo.stop(c.currentTime + 2);
    trickle = null;
  }
  const A = {
    id: 'still', icon: '🍃', zh: '静心', en: 'Sit still', pauseWalk: true, priority: 1, timeScale: 1,
    available() {
      const k = api.kid();
      return (inGarden(k.pos.x, k.pos.z, -0.3) || onIsland(k.pos.x, k.pos.z)) && !api.wet();
    },
    start() {
      const k = api.kid();
      S.t = 0; S.breaths = 0; S.lastPhase = ''; S.lineT = 6;
      S.spot.copy(k.pos);
      S.yaw = k.yaw;
      stool.position.copy(k.pos).addScaledVector(k.fw, -0.02);
      stool.rotation.y = k.yaw;
      stool.visible = true;
      const season = api.village.data.seasonOfMonth[String(api.month())];
      S.pool = [...LINES, ...(SEASON_LINES[season] || [])].sort(() => rnd() - 0.5);
      el.hidden = false;
      line.classList.remove('on');
      document.body.dataset.still = '1';
      cam.reset();
      startTrickle();
      if (life.dog) { life.dog.idle = 600; life.dog.goal = k.pos.clone().addScaledVector(k.side, 0.7); }
    },
    stop() {
      el.hidden = true;
      delete document.body.dataset.still;
      stool.visible = false;
      stopTrickle();
      const secs = Math.round(S.t);
      if (secs > 20) {
        api.record('still', (r) => ({...r, secs: (r.secs || 0) + secs, times: (r.times || 0) + 1}));
        api.toast(`🍃 静静地坐了 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒。\nYou sat still for a while. The garden kept growing.`, 5);
      }
      if (life.dog) life.dog.idle = 0;
    },
    press() {}, release() {},
    end() { api.finish(null); },
    update(dt) {
      S.t += dt;
      // four counts in, six counts out
      const c = S.t % 10, inhale = c < 4;
      const k = inhale ? c / 4 : 1 - (c - 4) / 6;
      const ease = 0.5 - 0.5 * Math.cos(k * Math.PI);
      ring.style.setProperty('--k', ease.toFixed(3));
      const phase = inhale ? 'in' : 'out';
      if (phase !== S.lastPhase) {
        ringTxt.textContent = inhale ? '吸 · in' : '呼 · out';
        if (phase === 'in' && S.lastPhase) S.breaths++;
        S.lastPhase = phase;
      }
      // a quiet line now and then
      S.lineT -= dt;
      if (S.lineT <= 0) {
        if (line.classList.contains('on')) { line.classList.remove('on'); S.lineT = 7 + rnd() * 6; }
        else {
          const [zh, en] = S.pool[(S.breaths + Math.floor(S.t / 13)) % S.pool.length];
          lineB.textContent = zh; lineS.textContent = en;
          line.classList.add('on');
          S.lineT = 9;
          if (zh.includes('鸡')) api.sounds.cluck();
        }
      }
      api.meter(null);
    },
    camera(c, dt) {
      // drifting slowly round the beds at a child's height, always coming back to the garden
      const a = S.yaw + Math.sin(S.t * 0.045) * 0.9;  // behind the child, swinging slowly from side to side
      const r = 2.4 + Math.sin(S.t * 0.07) * 0.5;
      const pos = new THREE.Vector3(S.spot.x + Math.sin(a) * r, S.spot.y + 1.35 + Math.sin(S.t * 0.11) * 0.15, S.spot.z + Math.cos(a) * r);
      const look = S.spot.clone().add(new THREE.Vector3(-Math.sin(S.yaw) * 4.5, 0.55, -Math.cos(S.yaw) * 4.5));
      cam.update(c, pos, look, dt, 0.8);
    },
    posture(rig) {
      // sitting on the stool, hands on the knees, head a little up
      const P = rig.parts;
      P.hips.position.y -= 0.3;
      P['leg L'].rotation.x = P['leg R'].rotation.x = 1.4;
      P['knee L'].rotation.x = P['knee R'].rotation.x = -1.4;
      P['arm L'].rotation.x = P['arm R'].rotation.x = 0.55;
      P.head.rotation.x = -0.08 + Math.sin(S.t * 0.6) * 0.02;
      P.torso.scale.y = 1 + Math.sin(S.t * Math.PI / 5) * 0.012;
    },
    state: S,
  };
  return A;
}
