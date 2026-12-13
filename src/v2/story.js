// The village as a little open world (Phase 10), after the way open-world games keep a place alive, in a
// gentle key: pocket money (零花钱), the village shop (小卖部) with seasonal snacks and zodiac picture cards,
// errands (跑腿) from Mum and the neighbours with a yellow marker and an objective line, 24 old things
// hidden around the village (旧物) to find, Mum calling you home for supper at dusk (her patience in hearts
// instead of wanted stars), and a round radar with the lanes, home, the shop and the errand's blip.
// Everything that should last is kept in localStorage `sv2-story`.
import * as THREE from 'three';
import {makeRig, POSE} from './creatures.js';
import {SPOTS, WHO} from './people.js';
import {freeView} from './acts/common.js';

const KEY = 'sv2-story';
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d === 'object') return d; } catch { /* private window */ }
  return {};
}
const money = (m) => (m >= 10 ? `${Math.floor(m / 10)}元${m % 10 ? `${m % 10}毛` : ''}` : `${m}毛`);
const dist2 = (a, x, z) => Math.hypot(a[0] - x, a[1] - z);

// ---------------------------------------------------------------- the shop's shelf (prices in 毛)
const SHELF = [
  {id: 'icepop', icon: '🍡', zh: '冰棍', en: 'Ice lolly', price: 1, months: [5, 6, 7, 8, 9], eat: ['咬一口，凉到脑门！', 'One bite — cold right up to your forehead!']},
  {id: 'spicy', icon: '🌶', zh: '辣条', en: 'Spicy strips', price: 2, eat: ['又辣又甜，手指头都舔干净了。', 'Hot and sweet; you lick every finger clean.']},
  {id: 'gum', icon: '🫧', zh: '泡泡糖', en: 'Bubble gum', price: 1, eat: ['吹了个大泡泡——啪！糊了一脸。', 'A huge bubble — pop! All over your face.']},
  {id: 'soda', icon: '🧃', zh: '橘子汽水', en: 'Orange soda', price: 5, months: [5, 6, 7, 8, 9], eat: ['一口气喝完，打了个大嗝。', 'Gone in one go, and a big burp.']},
  {id: 'card', icon: '🃏', zh: '画片', en: 'Picture card', price: 1},
  {id: 'marble', icon: '🔮', zh: '玻璃球', en: 'Marbles', price: 2, eat: ['五颗玻璃球，里面有彩色的花。', 'Five marbles with coloured petals inside.']},
  {id: 'sugar', icon: '🍬', zh: '水果糖', en: 'Fruit drops', price: 1, months: [10, 11, 12, 1, 2, 3, 4], eat: ['含在嘴里，甜一下午。', 'Sweet in your mouth all afternoon.']},
  {id: 'soy', icon: '🍶', zh: '酱油', en: 'Soy sauce', price: 0, errand: 'soy'},
];
const ZODIAC = [['🐭', '鼠'], ['🐮', '牛'], ['🐯', '虎'], ['🐰', '兔'], ['🐲', '龙'], ['🐍', '蛇'], ['🐴', '马'], ['🐑', '羊'], ['🐵', '猴'], ['🐔', '鸡'], ['🐶', '狗'], ['🐷', '猪']];

// ---------------------------------------------------------------- the old things hidden around the village
const OLD = [
  ['⭕', '铁环', 'Iron hoop', '用铁丝钩推着，满村跑一圈不倒。'], ['🪃', '弹弓', 'Slingshot', '树杈做的，皮筋是自行车内胎剪的。'],
  ['🌀', '陀螺', 'Spinning top', '用鞭子抽，越抽转得越欢。'], ['🎒', '沙包', 'Beanbag', '妈妈用碎布缝的，里面装的是玉米粒。'],
  ['🪶', '毽子', 'Shuttlecock', '鸡毛插在铜钱上，一口气能踢几十个。'], ['📕', '小人书', 'Picture book', '翻得卷了边，还是看不够。'],
  ['🎫', '粮票', 'Grain coupon', '大人说以前买粮食要用它。'], ['🍵', '搪瓷缸', 'Enamel mug', '上面印着红字和一朵大红花。'],
  ['📻', '收音机', 'Radio', '晚上爷爷用它听评书。'], ['🪔', '煤油灯', 'Oil lamp', '停电的晚上，就靠它写作业。'],
  ['🪁', '纸风车', 'Paper pinwheel', '举着跑，风车呼呼地转。'], ['🎐', '竹蜻蜓', 'Bamboo dragonfly', '双手一搓，飞得比房还高。'],
  ['🐯', '布老虎', 'Cloth tiger', '姥姥缝的，说能保佑小孩。'], ['🪇', '拨浪鼓', 'Rattle drum', '货郎一摇，小孩就围过来。'],
  ['🔭', '万花筒', 'Kaleidoscope', '转一下，就是另一朵花。'], ['🎵', '口琴', 'Harmonica', '只会吹一首《小星星》。'],
  ['✏️', '铅笔盒', 'Pencil box', '铁皮的，一开一合啪啪响。'], ['🧣', '红领巾', 'Red scarf', '每天早上系好了才去上学。'],
  ['🪀', '溜溜球', 'Yo-yo', '甩出去，还能自己回来。'], ['🧵', '跳绳', 'Skipping rope', '两个人摇，一群人跳。'],
  ['🥏', '弹珠', 'Glass marble', '藏在墙缝里的一颗，蓝色的。'], ['📮', '旧信封', 'Old envelope', '上面的邮票被小心地剪走了。'],
  ['⌚', '电子表', 'Digital watch', '一按就亮，能看见几点几分。'], ['🎞', '照片底片', 'Film negative', '对着太阳看，是一家人。'],
];

export function createStory(ctx) {
  const {scene, camera, walk, player, life, village, people, acts, sounds, getHour, getMonth, getSky, creatureTemplates} = ctx;
  const data = village.data, ground = data.nav.ground;
  let S = Object.assign({money: 5, cards: [], found: [], errands: {}, dinners: 0, late: 0, snacks: {}}, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage blocked */ } };
  const api = acts.api;

  // ---------------------------------------------------------------- HUD: money, objective, Mum's patience, radar
  const hud = document.createElement('div');
  hud.innerHTML = `
    <p id="v2-money" class="v2-money" hidden title="零花钱 Pocket money"></p>
    <p id="v2-goal" class="v2-goal" hidden></p>
    <p id="v2-patience" class="v2-patience" hidden title="妈妈的耐心 Mum’s patience"></p>
    <canvas id="v2-radar" class="v2-radar" width="300" height="300" hidden aria-label="Radar"></canvas>`;
  document.body.append(...hud.children);
  const moneyEl = document.getElementById('v2-money'), goalEl = document.getElementById('v2-goal');
  const patEl = document.getElementById('v2-patience'), radar = document.getElementById('v2-radar'), rc = radar.getContext('2d');
  function showMoney() { moneyEl.innerHTML = `<span title="零花钱 Pocket money">💰 ${money(S.money)}</span><span title="旧物 Old things found">🧸 ${S.found.length}/${OLD.length}</span>`; }
  showMoney();

  // ---------------------------------------------------------------- the shop front: counter, jars, sign, freezer
  const shop = new THREE.Group();
  shop.name = 'village shop';
  const M = (c) => new THREE.MeshLambertMaterial({color: c});
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; shop.add(m); return m; };
  const [cx, cz] = SPOTS.counter;
  box(2.4, 0.95, 0.55, M(0x8a5a3a), cx, ground + 0.475, cz);                   // the counter
  box(2.5, 0.05, 0.62, M(0xd8cfb8), cx, ground + 0.97, cz);                    // its top
  for (let i = 0; i < 5; i++) {                                                // sweet jars
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.26, 10), new THREE.MeshLambertMaterial({color: [0xe85a4a, 0xf2c14e, 0x6bbf59, 0xe78ac3, 0x5aa9e6][i], transparent: true, opacity: 0.85}));
    jar.position.set(cx - 0.9 + i * 0.42, ground + 1.13, cz + 0.05);
    shop.add(jar);
  }
  // the red sign board with the shop's name, painted on a canvas
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128;
  const sg = sc.getContext('2d');
  sg.fillStyle = '#c8322b'; sg.fillRect(0, 0, 512, 128);
  sg.strokeStyle = '#f4d27a'; sg.lineWidth = 8; sg.strokeRect(8, 8, 496, 112);
  sg.fillStyle = '#fff3c4'; sg.font = 'bold 74px "KaiTi", "STKaiti", "SimHei", serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
  sg.fillText('小 卖 部', 256, 68);
  const tex = new THREE.CanvasTexture(sc); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({map: tex}));
  sign.position.set(cx, ground + 2.75, cz + 1.27);
  sign.rotation.y = Math.PI;  // faces the lane (-z)
  shop.add(sign);
  const freezer = box(0.9, 0.85, 0.6, M(0xf3f1ea), cx + 1.85, ground + 0.425, cz + 0.1);
  box(0.92, 0.12, 0.62, M(0x4a8fd6), cx + 1.85, ground + 0.9, cz + 0.1);
  scene.add(shop);
  walk.setDynamic('shop counter', {cx, cz, hx: 1.25, hz: 0.3, c: 1, s: 0, low: ground - 1, high: ground + 1.2});
  walk.setDynamic('shop freezer', {cx: cx + 1.85, cz: cz + 0.1, hx: 0.45, hz: 0.3, c: 1, s: 0, low: ground - 1, high: ground + 1});

  // ---------------------------------------------------------------- the errand marker (a yellow ring and arrow)
  const marker = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 32, 1, true), new THREE.MeshBasicMaterial({color: 0xffd23a, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false}));
  ring.position.y = 0.8;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4), new THREE.MeshBasicMaterial({color: 0xffc21a}));
  arrow.rotation.x = Math.PI;
  marker.add(ring, arrow);
  marker.visible = false;
  scene.add(marker);

  // ---------------------------------------------------------------- the old things: glinting sprites
  const oldRoot = new THREE.Group();
  scene.add(oldRoot);
  function emojiTexture(e) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,248,200,0.95)'); grd.addColorStop(0.45, 'rgba(255,225,120,0.45)'); grd.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    g.font = '64px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(e, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const old = [];
  function placeOld() {
    if (old.length || !walk.nav) return;
    // fixed spots for every visitor: a seeded spiral of free places around home, out to about 330 m
    let seed = 20271990;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const [hx, hz] = SPOTS.home;
    for (let i = 0; i < OLD.length; i++) {
      for (let tries = 0; tries < 240; tries++) {
        const r = 25 + (i / OLD.length) * 300 * (0.7 + rnd() * 0.3), a = rnd() * Math.PI * 2;
        const x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r;
        const h = walk.standAt(x, z, ground);
        if (h === undefined || h > ground + 0.4 || (tries < 120 && !walk.solidAt(x, z, ground + 0.3, ground + 3, 3))) continue;  // tucked by a wall or tree
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: emojiTexture(OLD[i][0]), depthWrite: false}));
        sp.scale.setScalar(0.75);
        sp.position.set(x, h + 0.55, z);
        sp.visible = false;
        oldRoot.add(sp);
        old.push({i, sp, x, z});
        break;
      }
    }
  }

  // ---------------------------------------------------------------- the runaway hen for Granny's errand
  let hen = null;
  if (creatureTemplates?.['hen brown']) {
    const rig = makeRig(creatureTemplates['hen brown']);
    rig.root.visible = false;
    scene.add(rig.root);
    hen = {rig, pos: new THREE.Vector3(), yaw: 0, speed: 0, phase: 0, active: false};
  }
  function releaseHen() {
    const [gx, gz] = SPOTS.shop;
    for (let k = 0; k < 80; k++) {
      const a = Math.random() * Math.PI * 2, r = 35 + Math.random() * 30;
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      const h = walk.standAt(x, z, ground);
      if (h !== undefined && h < ground + 0.3) { hen.pos.set(x, h, z); break; }
    }
    hen.active = true;
    hen.rig.root.visible = true;
  }
  function updateHen(dt, t) {
    if (!hen?.active) return;
    const kx = player.position.x, kz = player.position.z;
    const dx = hen.pos.x - kx, dz = hen.pos.z - kz, d = Math.hypot(dx, dz);
    const running = life.kid.speed > 2.6;
    let want = 0;
    if (d < (running ? 6 : 2.2)) {  // runs from a running child; a slow, quiet approach gets close
      want = running ? 3.2 : 1.6;
      hen.yaw = Math.atan2(-dx, -dz) + Math.PI + Math.sin(t * 3) * 0.6;
    } else if (Math.random() < dt * 0.3) hen.yaw += (Math.random() - 0.5) * 2;
    hen.speed = THREE.MathUtils.damp(hen.speed, want || 0.3, 5, dt);
    const nx = hen.pos.x - Math.sin(hen.yaw) * hen.speed * dt, nz = hen.pos.z - Math.cos(hen.yaw) * hen.speed * dt;
    const h = walk.standAt(nx, nz, hen.pos.y);
    if (h !== undefined && Math.abs(h - hen.pos.y) < 0.4) hen.pos.set(nx, h, nz); else hen.yaw += 1.7;
    hen.phase += hen.speed * dt * 9;
    hen.rig.root.position.copy(hen.pos);
    hen.rig.root.rotation.y = hen.yaw;
    POSE.bird(hen.rig, t, hen.speed, hen.phase, {fly: want > 3 ? 0.4 : 0, peck: want ? 0 : (Math.sin(t * 1.3) > 0.6 ? 1 : 0)});
    if (d < 0.95) {  // caught
      hen.active = false;
      hen.rig.root.visible = false;
      sounds.boing();
      api.toast('抓住了！咯咯哒——🐔 快给奶奶送回去');
      E.step = 1;
    }
  }

  // ---------------------------------------------------------------- errands
  // each errand: who gives it, when, its steps (a target and a goal line) and the reward
  const ERRANDS = {
    soy: {giver: 'mum', zh: '打酱油', en: 'Fetch soy sauce', when: (h) => h >= 7 && h < 18.5,
      ask: [['妈妈：娃，去小卖部打瓶酱油，钱给你。', 'Mum: Run to the shop for a bottle of soy sauce — here’s the money.'], ['妈妈：剩下的钱你自己买糖吃。', 'Mum: Keep the change for sweets.']],
      steps: [{goal: '🍶 去小卖部打酱油 Buy soy sauce at the shop', target: () => SPOTS.shop},
        {goal: '🏠 把酱油拿回家 Bring it home', target: () => SPOTS.homeGate, arrive: 4}],
      reward: 2, done: ['妈妈：真能干！晚上给你炒个鸡蛋。', 'Mum: Good lad! I’ll fry you an egg tonight.']},
    water: {giver: 'mum', zh: '给大伯送水', en: 'Water for the farmer', when: (h) => (h >= 7.5 && h < 11) || (h >= 15 && h < 17.5),
      ask: [['妈妈：大伯在地里锄地，给他送壶水去。', 'Mum: Uncle is hoeing in the field — take him this kettle of water.']],
      steps: [{goal: '🫖 把水送到地里给大伯 Take the water to the field', target: () => personAt('farmer') || SPOTS.farm, talkTo: 'farmer'}],
      reward: 1, done: ['大伯：咕咚咕咚……好娃！这一毛钱拿去买冰棍。', 'Uncle: Gulp gulp… good boy! Here’s a mao for an ice lolly.']},
    hen: {giver: 'granny', zh: '帮奶奶找鸡', en: 'Granny’s runaway hen', when: () => Boolean(hen),
      ask: [['奶奶：哎呀，我那只芦花鸡跑丢了！', 'Granny: Oh dear, my speckled hen has run off!'], ['奶奶：慢慢走过去，别吓着它。', 'Granny: Walk up slowly — don’t frighten it.']],
      start: () => releaseHen(),
      steps: [{goal: '🐔 找到跑丢的鸡（慢慢靠近） Catch the hen — approach slowly', target: () => (hen?.active ? [hen.pos.x, hen.pos.z] : null)},
        {goal: '👵 把鸡送回给奶奶 Bring the hen back to Granny', target: () => personAt('granny') || SPOTS.shop, talkTo: 'granny'}],
      reward: 1, done: ['奶奶：好孩子！给你个煮鸡蛋，还热乎着呢。', 'Granny: Good child! Have a boiled egg, still warm.']},
    letter: {giver: 'postman', zh: '帮邮递员送信', en: 'A letter for Grandpa', when: () => true,
      ask: [['邮递员：小家伙，帮我把这封信给你家隔壁的老爷爷。', 'Postman: Little one, take this letter to the grandpa next door.']],
      steps: [{goal: '✉️ 把信送给老爷爷 Give the letter to Grandpa', target: () => personAt('grandpa') || [-58.2, 97.4], talkTo: 'grandpa'}],
      reward: 1, done: ['老爷爷：是我闺女寄来的！好，好……', 'Grandpa: From my daughter in the city! Good, good…']},
    icepops: {giver: 'kid girl', zh: '给小伙伴买冰棍', en: 'Ice lollies for friends', when: (h, m) => m >= 6 && m <= 8,
      ask: [['小芳：太热啦！你有钱没？买两根冰棍呗！', 'Fang: So hot! Got money? Buy us two ice lollies!']],
      steps: [{goal: '🍡 去小卖部买两根冰棍（2毛） Buy two ice lollies at the shop', target: () => SPOTS.shop, need: 'icepop2'},
        {goal: '👧 把冰棍给小芳和小胖 Bring them to Fang and Chubby', target: () => personAt('kid girl') || [-150, 70], talkTo: 'kid girl'}],
      reward: 0, card: true, done: ['小芳：嘿嘿，这张画片送你！', 'Fang: Hehe — have this picture card!']},
  };
  const doneToday = {};  // errands already given this village day
  let E = null;  // the errand under way: {id, step, carry}
  function personAt(id) { const p = people.byId(id); return p && p.mode !== 'in' ? [p.pos.x, p.pos.z] : null; }
  function startErrand(id) {
    const def = ERRANDS[id];
    E = {id, step: 0, bought: 0};
    def.start?.();
    sounds.chime();
  }
  function finishErrand() {
    const def = ERRANDS[E.id];
    S.money += def.reward;
    const rec = S.errands[E.id] || {count: 0};
    rec.count++;
    S.errands[E.id] = rec;
    let cardTxt = '';
    if (def.card) cardTxt = ' · ' + giveCard();
    save();
    showMoney();
    api.toast(`✅ 跑腿完成：${def.zh}${def.reward ? ` · +${money(def.reward)}` : ''}${cardTxt}`, 4.5);
    sounds.chime();
    E = null;
  }
  function giveCard() {
    const k = Math.floor(Math.random() * 12);
    const isNew = !S.cards.includes(k);
    if (isNew) S.cards.push(k);
    return `画片 ${ZODIAC[k][0]}${ZODIAC[k][1]}${isNew ? '（新！）' : ''}`;
  }

  // ---------------------------------------------------------------- the dinner call at dusk
  const D = {day: 0, lastHour: getHour(), called: -1, done: -1, patience: 3, t: 0};
  const DISH = {spring: '香椿炒鸡蛋', summer: '凉面和拍黄瓜', autumn: '玉米糁粥和炒豆角', winter: '白菜粉条炖豆腐'};
  const atHome = () => dist2(SPOTS.home, player.position.x, player.position.z) < 16;
  function updateDinner(dt) {
    const h = getHour();
    if (h < D.lastHour - 12) D.day++;  // a new village day
    D.lastHour = h;
    if (!walk.enabled) return;
    if (D.called !== D.day && D.done !== D.day && h >= 18.5 && h < 23) {
      if (atHome()) { D.done = D.day; return; }
      D.called = D.day; D.patience = 3; D.t = 0;
      api.toast('📣 “娃——回家吃饭喽——！” Mum is calling you home for supper', 5);
      ctx.supperSound?.();
    }
    if (D.called === D.day && D.done !== D.day) {
      D.t += dt;
      if (D.t > 25 && D.patience > 0) { D.t = 0; D.patience--; if (D.patience === 0) api.toast('📣 “再不回来就别吃了！” Mum is losing patience…', 4); }
      if (atHome()) {
        D.done = D.day;
        const dish = DISH[data.seasonOfMonth[String(getMonth())]];
        S.dinners++;
        if (D.patience === 0) S.late++;
        save();
        api.toast(D.patience > 0 ? `🍚 回家吃饭：${dish}。妈妈说：洗手去！` : `🍚 ${dish}已经凉了……挨了一顿说，还是吃得很香。`, 6);
      }
    }
    const show = D.called === D.day && D.done !== D.day;
    patEl.hidden = !show;
    if (show) patEl.textContent = `妈妈 ${'❤'.repeat(D.patience)}${'🤍'.repeat(3 - D.patience)}`;
  }

  // ---------------------------------------------------------------- activities: talk, Mum, the shop
  const camSmooth = {pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false};
  function twoShot(cam, dt, a, b) {
    // over the child's shoulder towards the villager (others standing around do not get in the way), else from the side
    const mid = a.clone().lerp(b, 0.62);
    mid.y += 1.1;
    const fw = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(), side = new THREE.Vector3(fw.z, 0, -fw.x);
    const y = a.y + 1.55;
    const want = freeView(walk, mid, [a.clone().addScaledVector(fw, -1.7).addScaledVector(side, 0.7).setY(y), a.clone().addScaledVector(fw, -1.7).addScaledVector(side, -0.7).setY(y),
      a.clone().addScaledVector(fw, -1.0).addScaledVector(side, 0.5).setY(y), mid.clone().addScaledVector(side, 3).setY(y)]);
    if (!camSmooth.init) { camSmooth.pos.copy(cam.position); camSmooth.look.copy(mid); camSmooth.init = true; }
    camSmooth.pos.lerp(want, 1 - Math.exp(-4 * dt));
    camSmooth.look.lerp(mid, 1 - Math.exp(-6 * dt));
    cam.position.copy(camSmooth.pos);
    cam.lookAt(camSmooth.look);
  }

  let talkP = null, lines = [], li = 0, afterTalk = null;
  function nextLine() {
    if (li >= lines.length) { const f = afterTalk; afterTalk = null; acts.stop(); f?.(); return; }
    const [zh, en] = lines[li++];
    api.say(zh, en);
    if (talkP) people.say(talkP, [zh, en], 99);
    api.action(li >= lines.length ? '好 OK · E' : '…… 接着说 Next · E');
    sounds.tick();
  }
  /** what talking to a villager adds: errand hand-ins and offers */
  function talkHooks(p) {
    const extra = [];
    if (E) {
      const def = ERRANDS[E.id], st = def.steps[E.step];
      if (st?.talkTo === p.id && (!st.need || E.bought >= 2)) {
        extra.push(...[def.done]);
        afterTalk = finishErrand;
        return extra;
      }
    } else {
      const h = getHour(), m = getMonth();
      for (const [id, def] of Object.entries(ERRANDS)) {
        if (def.giver !== p.id || !def.when(h, m)) continue;
        if (doneToday[id] === D.day) continue;
        extra.push(...def.ask);
        afterTalk = () => { startErrand(id); doneToday[id] = D.day; };
        return extra;
      }
    }
    return extra;
  }
  const talk = {
    id: 'talk', icon: '💬', pauseWalk: true, priority: 2,
    get zh() { const p = people.nearest(); return p ? `跟${p.who.zh}说话` : '说话'; },
    get en() { const p = people.nearest(); return p ? `Talk to ${p.who.en}` : 'Talk'; },
    available: () => Boolean(people.nearest()),
    start() {
      talkP = people.nearest();
      if (!talkP) return acts.stop();
      people.setTalking(talkP);
      if(talkP.id==='mother')document.body.dataset.kitchenTalk='1';
      camSmooth.init = false;
      afterTalk = null;
      const hooks = talkHooks(talkP);
      lines = hooks.length ? hooks : people.lines(talkP).slice(0, 3);
      li = 0;
      nextLine();
    },
    update() {},
    press: () => nextLine(),
    release() {},
    stop() { delete document.body.dataset.kitchenTalk; if (talkP?.bubble) talkP.bubble.hidden = true; people.setTalking(null); talkP = null; },
    camera(cam, dt) {
      if(talkP?.id==='mother'){
        // Keep the conversation inside the narrow kitchen, at the child's eye.
        life.child.root.visible=false;
        cam.position.copy(player.position);
        cam.lookAt(talkP.pos.x,talkP.pos.y+1.23,talkP.pos.z);
      }else if(talkP)twoShot(cam,dt,life.kid.pos,talkP.pos);
    },
  };

  const mum = {
    id: 'mum', icon: '🏠', pauseWalk: true, priority: 2, zh: '问妈妈有啥活', en: 'Ask Mum for a job',
    available: () => !E && atHome() && getHour() >= 7 && getHour() < 18.5 && ['soy', 'water'].some((id) => ERRANDS[id].when(getHour()) && doneToday[id] !== D.day),
    start() {
      const id = ['soy', 'water'].find((k) => ERRANDS[k].when(getHour()) && doneToday[k] !== D.day);
      talkP = null;
      lines = [...ERRANDS[id].ask];
      li = 0;
      afterTalk = () => { startErrand(id); doneToday[id] = D.day; };
      nextLine();
    },
    update() {}, press: () => nextLine(), release() {}, stop() {},
  };

  let shelf = [], sel = 0;
  const shopOpen = () => (people.byId('shopkeeper')?.mode ?? 'in') !== 'in';
  const shopAct = {
    id: 'shop', icon: '🏪', pauseWalk: true, priority: 2, zh: '小卖部买东西', en: 'Village shop',
    available: () => shopOpen() && dist2(SPOTS.shop, player.position.x, player.position.z) < 2.8,
    start() {
      const m = getMonth();
      shelf = SHELF.filter((it) => (!it.months || it.months.includes(m)) && (!it.errand || (E?.id === it.errand && E.step === 0)));
      sel = shelf.findIndex((it) => it.errand) >= 0 ? shelf.findIndex((it) => it.errand) : 0;
      if (E?.id === 'icepops' && E.step === 0) sel = Math.max(0, shelf.findIndex((it) => it.id === 'icepop'));
      api.leanButtons(true);
      api.second('走了 Leave · B');
      camSmooth.init = false;
      show();
      const p = people.byId('shopkeeper');
      if (p) people.say(p, ['要点啥？', 'What’ll it be?'], 3);
    },
    update() {},
    lean(dir, on) { if (!on) return; sel = (sel + dir + shelf.length) % shelf.length; sounds.tick(); show(); },
    second: () => acts.stop(),
    press() {
      const it = shelf[sel];
      if (!it) return;
      if (S.money < it.price) { api.say('钱不够……', 'Not enough money — run an errand for Mum'); sounds.boing(); return; }
      S.money -= it.price;
      sounds.pick();
      let msg = '';
      if (it.errand) { E.step = 1; msg = '酱油打好了，快拿回家！'; shelf = shelf.filter((x) => x !== it); sel = 0; }
      else if (it.id === 'card') msg = '撕开一看：' + giveCard();
      else if (E?.id === 'icepops' && E.step === 0 && it.id === 'icepop') {
        E.bought++;
        msg = E.bought >= 2 ? '两根冰棍，快送去，别化了！' : '再买一根！';
        if (E.bought >= 2) E.step = 1;
      } else { S.snacks[it.id] = (S.snacks[it.id] || 0) + 1; msg = it.eat?.[0] || ''; }
      save();
      showMoney();
      show(msg);
    },
    release() {},
    stop() { api.leanButtons(false); },
    camera(cam, dt) {
      const [x, z] = SPOTS.counter;
      const look = new THREE.Vector3(x - 0.2, ground + 1.15, z + 0.3);
      if (!camSmooth.init) { camSmooth.pos.copy(cam.position); camSmooth.look.copy(look); camSmooth.init = true; }
      camSmooth.pos.lerp(new THREE.Vector3(x + 2.2, ground + 2.0, z - 4.4), 1 - Math.exp(-4 * dt));
      camSmooth.look.lerp(look, 1 - Math.exp(-6 * dt));
      cam.position.copy(camSmooth.pos);
      cam.lookAt(camSmooth.look);
    },
  };
  function show(note = '') {
    const it = shelf[sel];
    api.say(`${it.icon} ${it.zh} · ${it.price ? money(it.price) : '妈妈给过钱了'}`, note || `${it.en} · 你有 ${money(S.money)} · ◀ ▶ 挑 choose`);
    api.action(`买 Buy · E`, {disabled: false});
  }
  acts.all.push(talk, mum, shopAct);

  // ---------------------------------------------------------------- radar
  const roads = Object.values(data.roads).map((r) => r.pts);
  const ponds = Object.values(data.pondShapes || {}).map((P) => P.outline);
  let radarExtra = null;
  function drawRadar() {
    const W = 300, R = 150, scale = 1.1;  // pixels per metre
    const px = player.position.x, pz = player.position.z, yaw = walk.yaw;
    rc.clearRect(0, 0, W, W);
    rc.save();
    rc.beginPath(); rc.arc(R, R, R - 4, 0, Math.PI * 2); rc.clip();
    rc.fillStyle = 'rgba(214, 224, 188, 0.92)'; rc.fillRect(0, 0, W, W);
    rc.translate(R, R);
    rc.rotate(yaw);  // the child's forward points up
    const P = (x, z) => [(x - px) * scale, (z - pz) * scale];
    rc.fillStyle = 'rgba(96, 150, 190, 0.85)';
    for (const o of ponds) { rc.beginPath(); o.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? rc.lineTo(a, b) : rc.moveTo(a, b); }); rc.fill(); }
    rc.strokeStyle = 'rgba(250, 246, 232, 0.95)'; rc.lineCap = 'round';
    for (const pts of roads) { rc.lineWidth = 5; rc.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? rc.lineTo(a, b) : rc.moveTo(a, b); }); rc.stroke(); }
    // the village lane in front of home (not a named road in the data)
    rc.lineWidth = 4; rc.beginPath(); { const [a, b] = P(-250, 93.5), [c, d] = P(15, 93.5); rc.moveTo(a, b); rc.lineTo(c, d); } rc.stroke();
    const blip = (x, z, txt, size = 20, edge = true) => {
      let [a, b] = P(x, z);
      const len = Math.hypot(a, b), max = R - 18;
      if (len > max) { if (!edge) return; a *= max / len; b *= max / len; }
      rc.save(); rc.translate(a, b); rc.rotate(-yaw);
      rc.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`; rc.textAlign = 'center'; rc.textBaseline = 'middle';
      rc.fillText(txt, 0, 0); rc.restore();
    };
    for (const p of people.people) if (p.mode !== 'in') { const [a, b] = P(p.pos.x, p.pos.z); if (Math.hypot(a, b) < R - 10) { rc.fillStyle = '#4a7bd0'; rc.beginPath(); rc.arc(a, b, 4, 0, 7); rc.fill(); } }
    blip(...SPOTS.home, '🏠', 22);
    if (shopOpen()) blip(...SPOTS.shop, '🏪', 20, false);
    const tgt = goalTarget();
    if (tgt) { const [a, b] = P(tgt[0], tgt[1]); const l = Math.hypot(a, b), m = R - 14, k = l > m ? m / l : 1; rc.fillStyle = '#ffcc1a'; rc.strokeStyle = '#7a5a00'; rc.lineWidth = 2; rc.beginPath(); rc.arc(a * k, b * k, 7, 0, 7); rc.fill(); rc.stroke(); }
    if (D.called === D.day && D.done !== D.day) blip(...SPOTS.home, '🍚', 18);
    radarExtra?.(blip, P, rc);  // the guide's marks: places not yet found, the first visit's next stop
    rc.restore();
    // the child in the middle, and north
    rc.fillStyle = '#e8473a'; rc.beginPath(); rc.moveTo(R, R - 10); rc.lineTo(R + 7, R + 7); rc.lineTo(R, R + 3); rc.lineTo(R - 7, R + 7); rc.closePath(); rc.fill();
    const nx = R + Math.sin(-yaw) * (R - 14) * -1, ny = R - Math.cos(-yaw) * (R - 14);
    rc.fillStyle = '#fff'; rc.font = 'bold 18px sans-serif'; rc.textAlign = 'center'; rc.textBaseline = 'middle'; rc.fillText('北', nx, ny);
    rc.lineWidth = 6; rc.strokeStyle = 'rgba(60, 60, 50, 0.55)'; rc.beginPath(); rc.arc(R, R, R - 4, 0, Math.PI * 2); rc.stroke();
  }
  function goalTarget() {
    if (D.called === D.day && D.done !== D.day) return SPOTS.homeGate;
    if (!E) return null;
    return ERRANDS[E.id].steps[E.step]?.target() || null;
  }

  // ---------------------------------------------------------------- journal pages
  function journalHtml() {
    const found = OLD.map(([e, zh, en, story], i) => {
      const f = S.found.includes(i);
      return `<li class="${f ? '' : 'v2-journal-unknown'}"><span class="v2-diary-icon">${f ? e : '❔'}</span><b>${f ? zh : '？？'}</b><small>${f ? story : en ? '还没找到 not found yet' : ''}</small></li>`;
    }).join('');
    const cards = ZODIAC.map(([e, zh], k) => `<li class="${S.cards.includes(k) ? '' : 'v2-journal-unknown'}"><span class="v2-diary-icon">${S.cards.includes(k) ? e : '🂠'}</span><b>${S.cards.includes(k) ? zh : '？'}</b></li>`).join('');
    const errands = Object.entries(ERRANDS).map(([id, d]) => `<li class="${S.errands[id]?.count ? '' : 'v2-journal-unknown'}"><b>${d.zh}</b><small>${d.en}${S.errands[id]?.count ? ` · ${S.errands[id].count} 次` : ''}</small></li>`).join('');
    return `<h3 class="v2-diary-title">旧物 · Old things (${S.found.length}/${OLD.length})</h3><ul class="v2-journal-grid v2-diary">${found}</ul>
      <h3 class="v2-diary-title">画片 · Zodiac cards (${S.cards.length}/12)</h3><ul class="v2-journal-grid v2-diary v2-cards">${cards}</ul>
      <h3 class="v2-diary-title">跑腿 · Errands · 零花钱 ${money(S.money)} · 回家吃饭 ${S.dinners} 次${S.late ? `（晚了 ${S.late} 次）` : ''}</h3><ul class="v2-journal-grid v2-diary">${errands}</ul>`;
  }

  // ---------------------------------------------------------------- per frame
  let glintT = 0, radarT = 0;
  return {
    setRadarExtra(fn) { radarExtra = fn; },
    get state() { return S; }, get errand() { return E; }, ERRANDS, OLD, startErrand, journalHtml,
    reset() { S = {money: 5, cards: [], found: [], errands: {}, dinners: 0, late: 0, snacks: {}}; save(); showMoney(); E = null; },
    dinner: D,
    update(dt, t) {
      const on = walk.enabled;
      moneyEl.hidden = !on;
      radar.hidden = !on;
      if (!on) { goalEl.hidden = true; marker.visible = false; patEl.hidden = true; return; }
      placeOld();
      updateHen(dt, t);
      // Sitting at home should never cost Mum's patience.
      if (acts.current?.id !== 'rooftop') updateDinner(dt);
      // the errand: arrival steps, the goal line and the marker
      const tgt = goalTarget();
      if (E) {
        const st = ERRANDS[E.id].steps[E.step];
        if (st?.arrive && tgt && dist2(tgt, player.position.x, player.position.z) < st.arrive) { E.step++; if (E.step >= ERRANDS[E.id].steps.length) finishErrand(); }
      }
      const line = D.called === D.day && D.done !== D.day ? '🍚 回家吃饭 Home for supper' : E ? ERRANDS[E.id].steps[E.step]?.goal : '';
      goalEl.hidden = !line;
      if (line) {
        const d = tgt ? Math.round(dist2(tgt, player.position.x, player.position.z)) : null;
        const txt = `${line}${d !== null ? ` · ${d} m` : ''}`;
        if (goalEl.textContent !== txt) goalEl.textContent = txt;
      }
      marker.visible = Boolean(tgt) && !acts.active;
      if (marker.visible) {
        const fl = walk.floorAt(tgt[0], tgt[1], ground + 0.5, 0.8) ?? ground;
        marker.position.set(tgt[0], fl, tgt[1]);
        arrow.position.y = 2.6 + Math.sin(t * 3) * 0.2;
        arrow.rotation.y = t * 2;
        ring.material.opacity = 0.22 + Math.sin(t * 4) * 0.08;
      }
      // the old things: visible when near, a chime when one is close, found by walking onto it
      glintT -= dt;
      for (const o of old) {
        if (S.found.includes(o.i)) { o.sp.visible = false; continue; }
        const d = dist2([o.x, o.z], player.position.x, player.position.z);
        o.sp.visible = d < 45;
        if (!o.sp.visible) continue;
        o.sp.position.y += (Math.sin(t * 2.2 + o.i) * 0.002);
        o.sp.material.rotation = Math.sin(t * 1.5 + o.i) * 0.15;
        if (d < 14 && glintT <= 0) { sounds.tick(); glintT = 2.5; }
        if (d < 1.4) {
          S.found.push(o.i);
          showMoney();
          save();
          const [e, zh, en, story] = OLD[o.i];
          sounds.chime();
          api.toast(`${e} 找到旧物：${zh} ${en}（${S.found.length}/${OLD.length}）\n${story}`, 6);
        }
      }
      if ((radarT -= dt) <= 0) { radarT = 1 / 20; drawRadar(); }
    },
  };
}
