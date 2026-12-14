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
  mother: [[16.8,18.6,{cook:true}]],
  grandpa: [[6, 12, {sit: [-58.2, 97.4, 0], fan: true}], [14.5, 20, {sit: [-58.2, 97.4, 0], fan: true}], [20, 21.5, {stand: [-58.6, 98.6, 0]}]],
  granny: [[7, 11, {sit: [-110.4, 99.9, 0.3]}], [15, 19.5, {sit: [-110.4, 99.9, 0.3]}]],
  shopkeeper: [[7, 21.5, {stand: [-116.7, 101.05, 0]}]],
  aunt: [[8, 11.5, {stand: [-108.6, 98.4, 1.9]}], [16, 19, {stand: [-108.6, 98.4, 1.9]}]],
  farmer: [[6, 7, {path: FARM_PATH}], [7, 11.5, {hoe: [-206, 190, -Math.PI / 2]}], [11.5, 12.5, {path: rev(FARM_PATH)}],
    [14, 15, {path: FARM_PATH}], [15, 18, {hoe: [-206, 190, -Math.PI / 2]}], [18, 19.2, {path: rev(FARM_PATH)}]],
  postman: [[9, 17, {path: POST_PATH, speed: 1.6, pingpong: true}]],
  'kid girl': [[7, 7.8, {path: SCHOOL_PATH, speed: 1.5}], [16.5, 19, {play: [-150, 70, 5.5, 0]}]],
  'kid boy': [[7, 7.8, {path: SCHOOL_PATH.map(([x, z]) => [x + 0.9, z + 0.6]), speed: 1.5}], [16.5, 19, {play: [-150, 70, 5.5, Math.PI]}]],
  // at work and at ease: washing clothes at the south pond, a basket of greens carried down the lane, two neighbours
  // chatting on their stools by the lane
  washer: [[8, 11, {wash: [-200, 87.9, 0, -0.5]}], [15, 17, {wash: [-200, 87.9, 0, -0.5]}], [17.2,18.6,{sweep:[-51.3,97.35,.31]}]],
  carrier: [[8.5, 12, {path: [[-60, 94.6], [-190, 94.6]], speed: 0.9, pingpong: true}], [15.5, 18.5, {path: [[-190, 94.6], [-60, 94.6]], speed: 0.9, pingpong: true}]],
  'chat a': [[9, 12, {sit: [-77.6, 96.4, -1.25], chat: 0}], [15, 19.5, {sit: [-77.6, 96.4, -1.25], chat: 0}]],
  'chat b': [[9, 12, {sit: [-76.2, 96.5, 1.25], chat: 1}], [15, 19.5, {sit: [-76.2, 96.5, 1.25], chat: 1}]],
};
// villagers who borrow another's model (nobody here is a portrait of a real person)
const TEMPLATE = {washer: 'woman', carrier: 'jacket', 'chat a': 'driver', 'chat b': 'young man'};
// who stays out in rain or snow (the shop stays open; children love snow)
const WEATHERPROOF = {mother:true, shopkeeper: true, 'kid girl': 'snow', 'kid boy': 'snow', postman: true};

export const WHO = {
  mother: {zh:'妈妈',en:'Mum',icon:'🏠'},
  grandpa: {zh: '老爷爷', en: 'Grandpa next door', icon: '👴'},
  granny: {zh: '奶奶', en: 'Granny', icon: '👵'},
  shopkeeper: {zh: '小卖部叔叔', en: 'The shopkeeper', icon: '🏪'},
  aunt: {zh: '婶婶', en: 'Auntie', icon: '👩'},
  farmer: {zh: '大伯', en: 'Uncle farmer', icon: '👨‍🌾'},
  postman: {zh: '邮递员', en: 'The postman', icon: '📮'},
  'kid girl': {zh: '小芳', en: 'Little Fang', icon: '👧'},
  'kid boy': {zh: '小胖', en: 'Chubby', icon: '👦'},
  washer: {zh: '嫂子', en: 'The neighbour’s wife', icon: '🧺'},
  carrier: {zh: '二叔', en: 'Second uncle', icon: '🥬'},
  'chat a': {zh: '李叔', en: 'Uncle Li', icon: '🧔'},
  'chat b': {zh: '小王哥', en: 'Brother Wang', icon: '🧑'},
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** greetings as the child passes: [zh, en] */
function greeting(id, c) {
  if(id==='mother')return ['回来了？先洗手。','You’re home! Wash your hands first.'];
  if (id==='washer' && c.hour>=17.2) return ['抬抬脚，扫到你啦。','Lift your feet, here comes the broom.'];
  const G = {
    grandpa: [['娃，慢点跑！', 'Slow down, kid!'], ['又去哪儿玩呀？', 'Off to play again?'], ['吃了没？', 'Had your meal?']],
    granny: [['乖娃，过来让奶奶看看', 'Come here, let Granny see you'], ['又长高了！', 'You’ve grown again!']],
    shopkeeper: [['今天买点啥？', 'What’ll it be today?'], ['冰棍刚进的货！', 'Fresh ice lollies!']],
    aunt: [['你妈喊你呢没？', 'Has your mum called you?'], ['别往坑边去啊', 'Keep away from the pond edge']],
    farmer: [['来地里帮忙啦？', 'Come to help in the field?'], ['今年麦子好！', 'Good wheat this year!']],
    postman: [['叮铃铃——有信！', 'Ring ring — post!'], ['让一让嘞', 'Mind your step']],
    'kid girl': [['来玩呀！', 'Come and play!'], ['你当老鹰！', 'You be the eagle!']],
    'kid boy': [['看我跑得快不快！', 'Look how fast I am!'], ['明天上学别迟到', 'Don’t be late for school']],
    washer: [['离水远点儿！', 'Stay back from the water!'], ['衣裳洗完就回去晒', 'Nearly done with the washing']],
    carrier: [['刚从地里拔的菜，新鲜着呢', 'Greens just pulled from the field'], ['让让，背篓宽', 'Mind the basket']],
    'chat a': [['哟，谁家娃呀？', 'Whose kid is this?'], ['过来坐会儿', 'Come and sit a while']],
    'chat b': [['又去哪儿疯呀？', 'Off running wild again?'], ['跟你说个事儿……算了', 'Let me tell you… never mind']],
  };
  const extra = [];
  if (c.wet) extra.push(['下雨了，快回家', 'It’s raining, run home']);
  if (c.night) extra.push(['天黑了，回家吧', 'It’s dark, go home']);
  return pick([...(G[id] || [['嗯', 'Hm']]), ...extra]);
}

/** a conversation: lines [zh, en], chosen by season, hour, weather (and the errand hooks in ctx) */
function conversation(id, c) {
  if(id==='mother')return [
    ['刚洗的西红柿，挑个红的。','I just washed those tomatoes. Pick a red one.'],
    ['站这儿吃吧，汁儿别滴到褂子上。','Eat it here. Mind the juice on your shirt.'],
    ['饭好了我喊你。','I’ll call you when supper’s ready.']
  ];
  const S = c.season, h = c.hour;
  if(id==='washer' && h>=17.2)return [
    ['刚扫完，风又送来几片叶子。','Just swept here. The wind brought me a few more leaves.'],
    ['再玩一小会儿就回家吧。','One more game, then home for supper.']
  ];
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
    washer: [
      ['坑里的水清，洗出来的衣裳香。', 'The pond is clear; the washing comes out smelling sweet.'],
      S === 'winter' ? ['这水冰手，可不敢让你下来。', 'The water bites your hands. Don’t you come down here.'] : ['看见没，那边有鱼冒泡。', 'See there? A fish blowing bubbles.'],
      ['回去跟你妈说，我下午去找她。', 'Tell your mum I’ll drop by this afternoon.'],
    ],
    carrier: [
      S === 'spring' ? ['荠菜正嫩，晚上包饺子。', 'The shepherd’s purse is tender. Dumplings tonight.'] : S === 'autumn' ? ['红薯叶子，喂猪的。', 'Sweet potato leaves, for the pig.'] : ['背篓里是给兔子割的草。', 'Grass for the rabbits in the basket.'],
      ['这背篓是你爷爷编的，结实。', 'Your grandpa wove this basket. Strong as anything.'],
    ],
    'chat a': [
      ['我跟你王哥说今年收成呢。', 'Telling your brother Wang about this year’s harvest.'],
      ['小孩儿家，听这干啥，玩去吧。', 'Grown-up talk. Off you go and play.'],
    ],
    'chat b': [
      ['李叔说当年他一顿能吃八个馍，你信不？', 'Uncle Li says he once ate eight buns at one meal. Believe it?'],
      h > 17 ? ['天快黑了，该回家了吧？', 'Getting dark — isn’t it time you went home?'] : ['今儿个大集，人可多了。', 'Big market day today. Crowds everywhere.'],
    ],
  };
  return [...(L[id] || [['……', '…']])];
}

export function createPeople({festivalOn, sweepSound, scene, templates, walk, player, village, getHour, getMonth, getSky}) {
  const data = village.data, ground = data.nav.ground;
  const root = new THREE.Group();
  root.name = 'villagers';
  scene.add(root);
  const stoolGeo = new THREE.BoxGeometry(0.34, 0.4, 0.3);
  const stoolMat = new THREE.MeshLambertMaterial({color: 0x9a6b42});
  const people = [];
  const wicker = new THREE.MeshLambertMaterial({color: 0xb08a4a}), greens = new THREE.MeshLambertMaterial({color: 0x5e9a36});
  const basinMat = new THREE.MeshLambertMaterial({color: 0x3f78b8}), clothMat = new THREE.MeshLambertMaterial({color: 0xe8e2d0}), stoneMat = new THREE.MeshLambertMaterial({color: 0x8a8478});
  for (const id of Object.keys(ROUTINES)) {
    const tpl = templates[TEMPLATE[id] ?? id];
    if (!tpl) continue;
    const rig = bakeRig(makeRig(tpl));
    rig.root.visible = false;
    root.add(rig.root);
    const stool = new THREE.Mesh(stoolGeo, stoolMat);
    stool.visible = false;
    stool.castShadow = true;
    root.add(stool);
    const hip = rig.rest.hips?.p.y ?? 0.9;
    const p = {id, rig, stool, who: WHO[id], hip, pos: new THREE.Vector3(), yaw: 0, speed: 0, phase: Math.random() * 6, lag: 0, seg: null,
      greetT: 0, bubble: null, bubbleT: 0, talking: false, shown: false, state: 'in', look: 0, props: null};
    if (id === 'carrier') {
      // a 背篓 on his back: a tapering wicker basket with greens heaped in it
      const b = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.14, 0.52, 10, 1, true), wicker);
      body.material.side = THREE.DoubleSide;
      b.add(body);
      for (const y of [-0.18, 0.05, 0.24]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.15 + (y + 0.26) * 0.12, 0.012, 4, 14), wicker); r.rotation.x = Math.PI / 2; r.position.y = y; b.add(r); }
      const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), greens); g.scale.set(1.1, 0.55, 1.1); g.position.y = 0.27; b.add(g);
      b.position.set(0, 0.26, 0.22);
      b.rotation.x = -0.12;
      b.traverse((o) => { o.castShadow = true; });
      rig.parts.torso.add(b);
    }
    if (id === 'washer') {
      p.broom = new THREE.Mesh(village.geometryByName('KIT bamboo broom'),village.kitMatDry);
      p.broom.visible=false;
      p.broom.castShadow=true;
      rig.root.add(p.broom);
      // a washing stone at the water's edge, the blue basin and a heap of clothes beside her
      const g = new THREE.Group();
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.45), stoneMat); st.position.set(0, -0.06, -0.62); st.rotation.x = 0.12; g.add(st);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.26), clothMat); cl.position.set(0.05, 0.03, -0.6); g.add(cl);
      const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.16, 14), basinMat); bs.position.set(0.62, 0.1, 0.05); g.add(bs);
      const heap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), clothMat); heap.scale.set(1, 0.5, 1); heap.position.set(0.62, 0.2, 0.05); g.add(heap);
      g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
      g.visible = false;
      root.add(g);
      p.props = g;
    }
    people.push(p);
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
    const elapsed = (hour - (p.lastHour ?? hour)) * SECS_PER_HOUR;
    p.lastHour = hour;
    if (entry !== p.seg || elapsed < 0 || elapsed > 1) {
      p.seg = entry; p.lag = 0; p.greetingPause = false;
    }
    if(p.id==='mother' && festivalOn?.() && hour>=17.5)entry=null;
    if (!entry) { p.mode = 'in'; return; }
    const w = p.id==='grandpa' && c.season==='summer' && hour>=20 ? R[1][2] : entry[2];
    p.fan = Boolean(w.fan) && c.season === 'summer';
    p.chat = w.chat ?? null;
    if(w.cook){
      p.pos.set(-35.73,.42,109.48);
      p.yaw=Math.PI/2;p.mode='cook';p.speed=0;
      return;
    }
    if (w.sweep) {
      const [x,z,yaw]=w.sweep;
      p.pos.set(x,floor(x,z),z);
      p.yaw=yaw; p.mode='sweep'; p.speed=0;
      return;
    }
    if (w.wash) {
      const [x, z, yaw, y] = w.wash;
      p.pos.set(x, y, z);
      p.yaw = yaw; p.speed = 0; p.mode = 'wash';
      return;
    }
    if (w.sit || w.stand || w.hoe) {
      const [x, z, yaw] = w.sit || w.stand || w.hoe;
      p.pos.set(x, floor(x, z), z);
      p.yaw = yaw; p.speed = 0;
      if(p.id==='grandpa' && p.fan && hour>=18.5){p.pos.set(-56.35,ground,97.29);p.yaw=-.42;}
      p.mode = w.sit ? 'sit' : w.hoe ? 'hoe' : 'stand';
      return;
    }
    if (w.play && c.season==='summer' && hour>=17 && hour<18.75) {
      // The two friends take turns chasing on the grass clear of the cycle lane.
      // Use play time so they still run while the calendar is paused.
      const t=playTime, boy=p.id==='kid boy';
      const a=t*.56 + (boy ? 1 : -1)*(.44+.15*Math.sin(t*.86));
      const x=-46.6+5.1*Math.cos(a),z=89.75+1.26*Math.sin(a);
      p.pos.set(x,floor(x,z),z);
      const vx=-5.1*Math.sin(a), vz=1.26*Math.cos(a);
      p.yaw=Math.atan2(-vx,-vz);
      p.speed=Math.hypot(vx,vz)*.56;
      p.mode='walk';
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
    // Hold the route clock only while village time advances, including during a conversation.
    const passing = p.id === 'postman' || p.id === 'carrier';
    const paused = passing && (p.talking || (p.greetingPause && p.hello > 0));
    if (paused && elapsed > 0 && elapsed <= 1) p.lag += elapsed;
    const speed = w.speed || 1.25;
    const t = (hour - entry[0]) * SECS_PER_HOUR - p.lag;
    const at = along(w.path, Math.max(0, t) * speed, w.pingpong);
    if (at.done && !w.pingpong) { p.mode = w.path === FARM_PATH || w.path.at(-1)[1] > 150 ? 'stand' : 'in'; if (p.mode === 'in') return; }
    p.pos.set(at.x, floor(at.x, at.z), at.z);
    if (at.yaw !== null) p.yaw = at.yaw;
    p.speed = at.done || paused ? 0 : speed;
    p.mode = at.done || paused ? 'stand' : 'walk';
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
      if (p.fan && P['forearm R']) { P['arm R'].rotation.x = 0.5; P['forearm R'].rotation.x = 1.3 + Math.sin(t * 3.7) * 0.31; P['forearm R'].rotation.z = Math.sin(t * 3.7) * 0.23; }
    }
    if(p.mode==='cook'){
      const stir=Math.sin(t*2.7),reach=.5+.5*Math.sin(t*.83);
      P.torso.rotation.x=.13+.05*reach;
      P.torso.rotation.y=.12*stir;
      P.head.rotation.x=.35-.2*Math.abs(p.look);
      P['arm L'].rotation.x=.86+.15*reach;
      P['arm R'].rotation.x=1.05+.14*stir;
      P['forearm L'].rotation.x=.88;
      P['forearm R'].rotation.x=.69+.13*Math.cos(t*2.7);
      P['forearm R'].rotation.z=.32*stir;
    }
    if (p.mode === 'sit' && p.chat !== null && !p.talking) {
      // the two neighbours take turns: one talks with his hands, the other nods
      const mine = Math.floor(t / 4) % 2 === p.chat;
      if (mine && !talkWith && !p.seatedVisitor) speaker = p;
      if (mine) { P['arm R'].rotation.x = 0.9 + Math.sin(t * 3.2) * 0.35; P['forearm R'] && (P['forearm R'].rotation.x = 1.0 + Math.sin(t * 4.1) * 0.3); }
      else P.head.rotation.x = Math.max(0, Math.sin(t * 2.2)) * 0.18;
    }
    if (p.broom) p.broom.visible=p.mode==='sweep';
    if (p.mode==='sweep') {
      const beat=t*4.1, stroke=Math.cos(beat);
      const swing=.47*stroke;
      p.broom.position.set(swing,.014,-.54);
      p.broom.rotation.set(.32,0,swing*.77);
      P.torso.rotation.x=.15+.045*Math.sin(beat);
      P.torso.rotation.y=-swing*.55;
      P.head.rotation.x=.24;
      for(const s of ['L','R']){
        P['arm '+s].rotation.x=s==='R'?.96:.62;
        P['arm '+s].rotation.z=(s==='R'?-.43:.42)+swing*.42;
        if(P['forearm '+s])P['forearm '+s].rotation.x=.45;
      }
      const cycle=Math.floor(beat/(2*Math.PI));
      if(p.stroke!==cycle){p.stroke=cycle;sweepSound(p.pos.x,p.pos.z);}
    }
    if (p.mode === 'wash') {
      // squatting at the water's edge, scrubbing the clothes on the stone
      P.hips.position.y -= p.hip * 0.6;
      P['leg L'].rotation.x = P['leg R'].rotation.x = 1.9;
      P['knee L'].rotation.x = P['knee R'].rotation.x = -2.3;
      P.torso.rotation.x = 0.55;
      const k = Math.sin(t * 5.5);
      P['arm L'].rotation.x = 1.0 + k * 0.25; P['arm R'].rotation.x = 1.0 - k * 0.25;
      P['forearm L'] && (P['forearm L'].rotation.x = 0.5); P['forearm R'] && (P['forearm R'].rotation.x = 0.5);
    }
    if (p.mode === 'hoe') {
      const k = (Math.sin(t * 2.4) + 1) / 2;  // raise and strike
      P.torso.rotation.x = 0.25 + k * 0.2;
      P['arm L'].rotation.x = P['arm R'].rotation.x = 0.6 + k * 1.3;
    }
    if (p.mode === 'stand' && !p.talking) P['arm L'].rotation.x = Math.sin(t * 0.8 + p.phase) * 0.08;
    if (p.talking) { P['arm R'].rotation.x = 0.4 + Math.sin(t * 3) * 0.25; P['forearm R'] && (P['forearm R'].rotation.x = 0.8); }
    P.head.rotation.y = p.look;
    if (p.hello > 0 && !p.talking) {
      const u = 1 - p.hello / 1.6;
      const ease = Math.sin(u * Math.PI);
      P.head.rotation.x += .18 * Math.sin(2 * Math.PI*u) * ease;
      if (p.mode === 'stand' && !p.props && P['forearm R']) {
        P['arm R'].rotation.x += 1.16 * ease;
        P['forearm R'].rotation.x += 1.32 * ease;
        P['forearm R'].rotation.z += Math.sin(u * 5 * Math.PI) * .37 * ease;
      }
    }
  }

  function inReach(p){
    if(p.id==='mother')return walk.feet<1 && player.position.x< -33.85 && player.position.x> -37 && player.position.z>107.65 && player.position.z<111.2;
    return true;
  }
  let talkWith = null, speaker = null, playTime=0;
  const kid = new THREE.Vector3();
  return {
    root, people, say,
    get talking() { return talkWith; },
    get speaker() { return speaker; },
    /** the nearest villager out of doors within r metres of the child, or null */
    nearest(r = 2.6) {
      let best = null, bd = r;
      for (const p of people) {
        if (p.mode === 'in' || !p.shown || !inReach(p)) continue;
        const d = Math.hypot(p.pos.x - player.position.x, p.pos.z - player.position.z);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    },
    byId: (id) => people.find((p) => p.id === id),
    lines: (p) => conversation(p.id, ctxNow()),
    setTalking(p) { if (talkWith) talkWith.talking = false; talkWith = p; if (p) p.talking = true; },
    update(dt, t, camera) {
      speaker = null;
      const hour = getHour(), c = ctxNow();
      if(walk.enabled && !talkWith?.id.startsWith('kid ')) playTime+=dt;
      kid.set(player.position.x, walk.feet ?? ground, player.position.z);
      for (const p of people) {
        const prev = p.pos.clone();
        const wasShown = p.shown;
        if(!(p.id==='mother' && p.talking))place(p, hour, c, dt);
        const out = p.mode !== 'in' && walk.enabled;
        const near = out && kid.distanceTo(p.pos) < 70;
        // walkers wait for the child instead of walking through him
        if (out && wasShown && p.speed > 0 && Math.hypot(kid.x - p.pos.x, kid.z - p.pos.z) < 0.9) { p.lag += dt; p.pos.copy(prev); p.speed = 0; }
        if (p.talking) { p.speed = 0; p.yaw = Math.atan2(-(kid.x - p.pos.x), -(kid.z - p.pos.z)); if (p.mode !== 'sit') p.mode = 'stand'; }
        p.shown = near;
        p.rig.root.visible = near;
        p.stool.visible = near && p.mode === 'sit';
        if (p.props) {
          p.props.visible = near && p.mode === 'wash';
          if (p.props.visible) { p.props.position.set(p.pos.x, p.pos.y, p.pos.z); p.props.rotation.y = p.yaw; }
        }
        if (!near) { p.hello = 0; if (p.bubble) p.bubble.hidden = true; continue; }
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
        if(p.mode==='cook')want=inReach(p) && d<2.8 ? want*.8 : 0;
        if(p.seatedVisitor)want=p.seatedVisitor==='lane' ? .44 : -.58;
        p.look = THREE.MathUtils.damp(p.look, want, 4, dt);
        p.hello = Math.max(0, (p.hello || 0) - dt);
        pose(p, t);
        // a greeting as the child passes
        p.greetT -= dt;
        if(!inReach(p) && p.bubble && !p.talking)p.bubble.hidden=true;
        if (inReach(p) && d < 5 && p.greetT <= 0 && !p.talking && !talkWith) {
          p.greetingPause = p.mode === 'walk';
          p.hello = 1.6;
          say(p, greeting(p.id, c));
          p.greetT = 50 + Math.random() * 30;
        }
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
