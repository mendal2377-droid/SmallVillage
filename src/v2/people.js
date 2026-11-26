// The villagers (Phase 10): ordinary village folk with daily routines that follow the calendar's hour and the
// weather — grandpa fanning himself at his gate, granny chatting by the shop, the farmer walking out to the
// wheat with a hoe, the postman's round, the shopkeeper at the counter, two children playing after school.
// They greet the child as he passes (a speech bubble) and can be talked to (E), each with lines for the
// season, the hour, the weather and the errands. Rigs from villagers.glb (kit/build_villagers.py) are posed
// with the same biped gait as the child. Nobody here is a portrait of a real person.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {makeRig, bakeRig, POSE} from './creatures.js';
import {MODELS_V} from './village.js';

const nameOf = (o) => o.userData.name || o.name;
const SECS_PER_HOUR = 40;  // the calendar runs one village hour every 40 seconds

export async function loadVillagers(material) {
  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
  const gltf = await loader.loadAsync('/models/v2/villagers.glb?v=' + MODELS_V);
  const templates = {};
  gltf.scene.traverse((o) => {
    const n = nameOf(o);
    if (n.startsWith('RIG ')) templates[n.slice(4)] = o;
    if (o.isMesh) { o.material = material; o.castShadow = true; o.receiveShadow = true; }
  });
  return templates;
}

// ---------------------------------------------------------------- places (three.js x, z)
export const SPOTS = {
  home: [-38.7, 118], homeGate: [-38.5, 97.5],
  shop: [-117, 98.8],             // where a customer stands at the counter
  counter: [-117, 100.15],
  farm: [-206, 190],
};
const LANE = 93.5;
const FARM_PATH = [[-84, LANE], [-201, LANE], [-202, 150], [-204, 189]];
const POST_PATH = [[-200, LANE], [-8, LANE], [-8, -64], [-200, -64]];
const SCHOOL_PATH = [[-66, LANE], [-8, LANE], [-8, -60], [-33, -150]];
const rev = (p) => [...p].reverse();

// a routine: [from hour, to hour, what]; outside every entry the villager is indoors
const ROUTINES = {
  grandpa: [[6, 12, {sit: [-58.2, 97.4, 0], fan: true}], [14.5, 20, {sit: [-58.2, 97.4, 0], fan: true}], [20, 21.5, {stand: [-58.6, 98.6, 0]}]],
  granny: [[7, 11, {sit: [-110.4, 99.9, 0.3]}], [15, 19.5, {sit: [-110.4, 99.9, 0.3]}]],
  shopkeeper: [[7, 21.5, {stand: [-116.7, 101.05, 0]}]],
  aunt: [[8, 11.5, {stand: [-108.6, 98.4, 1.9]}], [16, 19, {stand: [-108.6, 98.4, 1.9]}]],
  farmer: [[6, 7, {path: FARM_PATH}], [7, 11.5, {hoe: [-206, 190, -Math.PI / 2]}], [11.5, 12.5, {path: rev(FARM_PATH)}],
    [14, 15, {path: FARM_PATH}], [15, 18, {hoe: [-206, 190, -Math.PI / 2]}], [18, 19.2, {path: rev(FARM_PATH)}]],
  postman: [[9, 17, {path: POST_PATH, speed: 1.6, pingpong: true}]],
  'kid girl': [[7, 7.8, {path: SCHOOL_PATH, speed: 1.5}], [16.5, 19, {play: [-150, 70, 5.5, 0]}]],
  'kid boy': [[7, 7.8, {path: SCHOOL_PATH.map(([x, z]) => [x + 0.9, z + 0.6]), speed: 1.5}], [16.5, 19, {play: [-150, 70, 5.5, Math.PI]}]],
};
// who stays out in rain or snow (the shop stays open; children love snow)
const WEATHERPROOF = {shopkeeper: true, 'kid girl': 'snow', 'kid boy': 'snow', postman: true};

export const WHO = {
  grandpa: {zh: '老爷爷', en: 'Grandpa next door', icon: '👴'},
  granny: {zh: '奶奶', en: 'Granny', icon: '👵'},
  shopkeeper: {zh: '小卖部叔叔', en: 'The shopkeeper', icon: '🏪'},
  aunt: {zh: '婶婶', en: 'Auntie', icon: '👩'},
  farmer: {zh: '大伯', en: 'Uncle farmer', icon: '👨‍🌾'},
  postman: {zh: '邮递员', en: 'The postman', icon: '📮'},
  'kid girl': {zh: '小芳', en: 'Little Fang', icon: '👧'},
  'kid boy': {zh: '小胖', en: 'Chubby', icon: '👦'},
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** greetings as the child passes: [zh, en] */
function greeting(id, c) {
  const G = {
    grandpa: [['娃，慢点跑！', 'Slow down, kid!'], ['又去哪儿玩呀？', 'Off to play again?'], ['吃了没？', 'Had your meal?']],
    granny: [['乖娃，过来让奶奶看看', 'Come here, let Granny see you'], ['又长高了！', 'You’ve grown again!']],
    shopkeeper: [['今天买点啥？', 'What’ll it be today?'], ['冰棍刚进的货！', 'Fresh ice lollies!']],
    aunt: [['你妈喊你呢没？', 'Has your mum called you?'], ['别往坑边去啊', 'Keep away from the pond edge']],
    farmer: [['来地里帮忙啦？', 'Come to help in the field?'], ['今年麦子好！', 'Good wheat this year!']],
    postman: [['叮铃铃——有信！', 'Ring ring — post!'], ['让一让嘞', 'Mind your step']],
    'kid girl': [['来玩呀！', 'Come and play!'], ['你当老鹰！', 'You be the eagle!']],
    'kid boy': [['看我跑得快不快！', 'Look how fast I am!'], ['明天上学别迟到', 'Don’t be late for school']],
  };
  const extra = [];
  if (c.wet) extra.push(['下雨了，快回家', 'It’s raining, run home']);
  if (c.night) extra.push(['天黑了，回家吧', 'It’s dark, go home']);
  return pick([...(G[id] || [['嗯', 'Hm']]), ...extra]);
}

/** a conversation: lines [zh, en], chosen by season, hour, weather (and the errand hooks in ctx) */
function conversation(id, c) {
  const S = c.season, h = c.hour;
  const L = {
    grandpa: [
      S === 'summer' ? ['这天热得，扇子都不顶用。', 'So hot even the fan gives up.'] : S === 'winter' ? ['冬天就得晒晒太阳，暖和。', 'In winter you sit in the sun. Warm.'] : ['这风吹着真舒坦。', 'What a pleasant breeze.'],
      ['我小时候啊，村里就一口井，天不亮就去挑水。', 'When I was little the village had one well. We fetched water before dawn.'],
      ['你们现在多好，有电视看。', 'You lot have it good now — television!'],
      ['去吧，玩去吧，别跑远了。', 'Go on, go and play. Don’t go too far.'],
    ],
    granny: [
      ['哎哟，我的乖娃！', 'Oh, my dear child!'],
      S === 'autumn' ? ['红薯下来了，回头奶奶给你烤一个。', 'Sweet potatoes are in. I’ll roast you one.'] : ['来，奶奶兜里有块糖。', 'Here, Granny has a sweet in her pocket.'],
      ['你爸小时候也跟你一样，一天到晚不着家。', 'Your dad was just like you — never home all day.'],
    ],
    shopkeeper: [
      ['买东西走柜台前头来。', 'Come round to the counter to buy.'],
      S === 'summer' ? ['冰棍一毛一根，奶油的两毛。', 'Ice lollies a mao each.'] : ['画片刚进了一套新的，十二生肖。', 'New picture cards — the twelve zodiac animals.'],
      ['钱不够？帮你妈跑跑腿就有了。', 'Short of money? Run errands for your mum.'],
    ],
    aunt: [
      ['你家的狗又跟着你跑出来了？', 'Your dog followed you out again?'],
      h > 16 ? ['快去吧，一会儿你妈该喊你吃饭了。', 'Go on, your mum will call you for supper soon.'] : ['今儿个太阳好，被子都晒出去了。', 'Good sun today — all the quilts are out.'],
      ['长大了要好好念书啊。', 'Study hard when you’re older.'],
    ],
    farmer: [
      S === 'summer' && c.month === 6 ? ['麦子熟了，过几天就割。', 'The wheat’s ripe; we cut it in a few days.'] : S === 'autumn' ? ['玉米掰完了，该种麦了。', 'Maize is in; time to sow the wheat.'] : S === 'winter' ? ['冬天地里没啥活，浇浇麦子。', 'Not much to do in winter. Water the wheat.'] : ['锄锄草，松松土。', 'Hoe the weeds, loosen the soil.'],
      ['种地啊，看天吃饭。', 'Farming — you eat by the grace of the sky.'],
      ['去吧，别踩了麦苗。', 'Off you go, don’t step on the seedlings.'],
    ],
    postman: [
      ['我这一天，得把这几个村跑个遍。', 'I ride round all the villages every day.'],
      ['谁家有信，我一按铃就知道。', 'One ring of my bell and they know there’s post.'],
    ],
    'kid girl': [
      ['我们在玩老鹰捉小鸡！', 'We’re playing eagle and chicks!'],
      S === 'winter' ? ['下雪了堆雪人去不去？', 'Snow! Want to build a snowman?'] : ['明天上学你等等我。', 'Wait for me tomorrow on the way to school.'],
    ],
    'kid boy': [
      ['我画片比你多！', 'I’ve got more picture cards than you!'],
      ['你有玻璃球没？咱弹一盘。', 'Got marbles? Let’s play a round.'],
    ],
  };
  return [...(L[id] || [['……', '…']])];
}

export function createPeople({scene, templates, walk, player, village, getHour, getMonth, getSky}) {
  const data = village.data, ground = data.nav.ground;
  const root = new THREE.Group();
  root.name = 'villagers';
  scene.add(root);
  const stoolGeo = new THREE.BoxGeometry(0.34, 0.4, 0.3);
  const stoolMat = new THREE.MeshLambertMaterial({color: 0x9a6b42});
  const people = [];
  for (const id of Object.keys(ROUTINES)) {
    if (!templates[id]) continue;
    const rig = bakeRig(makeRig(templates[id]));
    rig.root.visible = false;
    root.add(rig.root);
    const stool = new THREE.Mesh(stoolGeo, stoolMat);
    stool.visible = false;
    stool.castShadow = true;
    root.add(stool);
    const hip = rig.rest.hips?.p.y ?? 0.9;
    people.push({id, rig, stool, who: WHO[id], hip, pos: new THREE.Vector3(), yaw: 0, speed: 0, phase: Math.random() * 6, lag: 0, seg: null,
      greetT: 0, bubble: null, bubbleT: 0, talking: false, shown: false, state: 'in', look: 0});
  }

  // speech bubbles over heads
  const bubbles = document.createElement('div');
  bubbles.className = 'v2-bubbles';
  document.body.append(bubbles);
  function say(p, [zh, en], secs = 3.5) {
    if (!p.bubble) { p.bubble = document.createElement('p'); p.bubble.className = 'v2-bubble'; bubbles.append(p.bubble); }
    p.bubble.innerHTML = `<b>${zh}</b><small>${en}</small>`;
    p.bubble.hidden = false;
    p.bubbleT = secs;
  }

  function season() { return data.seasonOfMonth[String(getMonth())]; }
  function ctxNow() {
    const sky = getSky();
    return {season: season(), month: getMonth(), hour: getHour(), wet: ['rain', 'summer storm', 'snow day'].includes(sky),
      snow: sky === 'snow day', night: ['night', 'dusk'].includes(sky)};
  }

  const tmp = new THREE.Vector3();
  function floor(x, z) {
    if (!walk.nav) return ground;
    const h = walk.floorAt(x, z, ground + 0.5, 0.8);
    return h === undefined ? ground : h;
  }
  function along(path, dist, pingpong) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); total += l; }
    let d = dist, dir = 1;
    if (pingpong) { const k = Math.floor(d / total); d %= total; if (k % 2) { d = total - d; dir = -1; } } else if (d >= total) return {x: path.at(-1)[0], z: path.at(-1)[1], yaw: null, done: true};
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) {
        const t = Math.min(1, d / seg[i]), [x0, z0] = path[i], [x1, z1] = path[i + 1];
        const dx = (x1 - x0) * dir, dz = (z1 - z0) * dir;
        return {x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, yaw: Math.atan2(-dx, -dz), done: false};
      }
      d -= seg[i];
    }
    return {x: path[0][0], z: path[0][1], yaw: 0, done: true};
  }

  /** where each villager is for this hour (and weather): sets p.pos, p.yaw, p.mode, p.speed */
  function place(p, hour, c, dt) {
    const R = ROUTINES[p.id];
    let entry = null;
    for (const e of R) if (hour >= e[0] && hour < e[1]) { entry = e; break; }
    const wp = WEATHERPROOF[p.id];
    if (entry && c.wet && !(wp === true || (wp === 'snow' && c.snow))) entry = null;
    if (entry !== p.seg) { p.seg = entry; p.lag = 0; }
    if (!entry) { p.mode = 'in'; return; }
    const w = entry[2];
    p.fan = Boolean(w.fan) && c.season === 'summer';
    if (w.sit || w.stand || w.hoe) {
      const [x, z, yaw] = w.sit || w.stand || w.hoe;
      p.pos.set(x, floor(x, z), z);
      p.yaw = yaw; p.speed = 0;
      p.mode = w.sit ? 'sit' : w.hoe ? 'hoe' : 'stand';
      return;
    }
    if (w.play) {
      const [cx, cz, r, ph] = w.play;
      const t = (hour - entry[0]) * SECS_PER_HOUR - p.lag;
      const a = ph + t * 0.42;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.7;
      const ox = p.pos.x, oz = p.pos.z;
      p.pos.set(x, floor(x, z), z);
      p.yaw = Math.atan2(-(x - ox), -(z - oz));
      p.speed = 2.3;
      p.mode = 'walk';
      return;
    }
    const speed = w.speed || 1.25;
    const t = (hour - entry[0]) * SECS_PER_HOUR - p.lag;
    const at = along(w.path, Math.max(0, t) * speed, w.pingpong);
    if (at.done && !w.pingpong) { p.mode = w.path === FARM_PATH || w.path.at(-1)[1] > 150 ? 'stand' : 'in'; if (p.mode === 'in') return; }
    p.pos.set(at.x, floor(at.x, at.z), at.z);
    if (at.yaw !== null) p.yaw = at.yaw;
    p.speed = at.done ? 0 : speed;
    p.mode = at.done ? 'stand' : 'walk';
  }

  function pose(p, t) {
    const R = p.rig, P = R.parts;
    POSE.biped(R, t, p.speed, p.phase);
    if (p.mode === 'sit') {
      P.hips.position.y -= p.hip * 0.47;
      P['leg L'].rotation.x = P['leg R'].rotation.x = 1.45;
      P['knee L'].rotation.x = P['knee R'].rotation.x = -1.4;
      P['arm L'].rotation.x = P['arm R'].rotation.x = 0.35;
      P['forearm L'] && (P['forearm L'].rotation.x = 0.6);
      if (p.fan && P['forearm R']) { P['arm R'].rotation.x = 0.5; P['forearm R'].rotation.x = 1.3 + Math.sin(t * 7) * 0.25; P['forearm R'].rotation.z = Math.sin(t * 7) * 0.2; }
    }
    if (p.mode === 'hoe') {
      const k = (Math.sin(t * 2.4) + 1) / 2;  // raise and strike
      P.torso.rotation.x = 0.25 + k * 0.2;
      P['arm L'].rotation.x = P['arm R'].rotation.x = 0.6 + k * 1.3;
    }
    if (p.mode === 'stand' && !p.talking) P['arm L'].rotation.x = Math.sin(t * 0.8 + p.phase) * 0.08;
    if (p.talking) { P['arm R'].rotation.x = 0.4 + Math.sin(t * 3) * 0.25; P['forearm R'] && (P['forearm R'].rotation.x = 0.8); }
    P.head.rotation.y = p.look;
  }

  let talkWith = null;
  const kid = new THREE.Vector3();
  return {
    root, people, say,
    get talking() { return talkWith; },
    /** the nearest villager out of doors within r metres of the child, or null */
    nearest(r = 2.6) {
      let best = null, bd = r;
      for (const p of people) {
        if (p.mode === 'in' || !p.shown) continue;
        const d = Math.hypot(p.pos.x - player.position.x, p.pos.z - player.position.z);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    },
    byId: (id) => people.find((p) => p.id === id),
    lines: (p) => conversation(p.id, ctxNow()),
    setTalking(p) { if (talkWith) talkWith.talking = false; talkWith = p; if (p) p.talking = true; },
    update(dt, t, camera) {
      const hour = getHour(), c = ctxNow();
      kid.set(player.position.x, walk.feet ?? ground, player.position.z);
      for (const p of people) {
        const prev = p.pos.clone();
        place(p, hour, c, dt);
        const out = p.mode !== 'in' && walk.enabled;
        const near = out && kid.distanceTo(p.pos) < 70;
        // walkers wait for the child instead of walking through him
        if (out && p.speed > 0 && Math.hypot(kid.x - p.pos.x, kid.z - p.pos.z) < 0.9) { p.lag += dt; p.pos.copy(prev); p.speed = 0; }
        if (p.talking) { p.speed = 0; p.yaw = Math.atan2(-(kid.x - p.pos.x), -(kid.z - p.pos.z)); if (p.mode !== 'sit') p.mode = 'stand'; }
        p.shown = near;
        p.rig.root.visible = near;
        p.stool.visible = near && p.mode === 'sit';
        if (!near) { if (p.bubble) p.bubble.hidden = true; continue; }
        p.phase += p.speed * dt * 3.1;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        if (p.stool.visible) {
          tmp.set(0, 0, 0.12).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw);
          p.stool.position.set(p.pos.x + tmp.x, p.pos.y + 0.2, p.pos.z + tmp.z);
          p.stool.rotation.y = p.yaw;
        }
        // turn the head towards the child when he comes close
        const d = kid.distanceTo(p.pos);
        let want = 0;
        if (d < 6) {
          const a = Math.atan2(-(kid.x - p.pos.x), -(kid.z - p.pos.z)) - p.yaw;
          want = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.1, 1.1);
        }
        p.look = THREE.MathUtils.damp(p.look, want, 4, dt);
        pose(p, t);
        // a greeting as the child passes
        p.greetT -= dt;
        if (d < 5 && p.greetT <= 0 && !p.talking && !talkWith) { say(p, greeting(p.id, c)); p.greetT = 50 + Math.random() * 30; }
        if (p.bubble && !p.bubble.hidden) {
          if (!p.talking && (p.bubbleT -= dt) <= 0) p.bubble.hidden = true;
          tmp.set(p.pos.x, p.pos.y + p.hip * 2.15, p.pos.z).project(camera);
          const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
          p.bubble.style.visibility = vis ? 'visible' : 'hidden';
          if (vis) p.bubble.style.transform = `translate(${(tmp.x + 1) * 50}vw, ${(1 - tmp.y) * 50}vh) translate(-50%, -100%)`;
        }
      }
    },
  };
}
